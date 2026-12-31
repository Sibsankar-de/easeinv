import { JobStatus, JobType, Prisma } from "@prisma/client";
import { webBuilderJobPayloadConverter } from "../converters/job.converter";
import { webBuilderTasksConverter } from "../converters/webBuilder.converter";
import { WebBuilderQuestion, WebBuilderTask } from "../dto/webBuilder.dto";
import { JobErrorCode } from "../enums/job.enum";
import {
  WebBuilderEventType,
  WebBuilderStage,
  WebBuilderTaskState,
} from "../enums/webBuilder.enum";
import { prisma } from "../lib/prisma";
import { WebBuilderEvent } from "../schemas/webBuilder.schema";
import { createModuleLogger } from "../utils/logger";
import { ACTIVE_JOB_STATUSES, createJob, finishJob } from "./job.service";
import {
  completeWebBuilderJob,
  dispatchWebBuilderJob,
  emitWebBuilderJob,
  failWebBuilderJob,
} from "./webBuilder.service";
import { startWebStorePreview } from "./webStorePreview.service";

const log = createModuleLogger(import.meta.url);

const activeJobSelect = {
  id: true,
  storeId: true,
  type: true,
  status: true,
  payload: true,
  stage: true,
  webBuilderMessage: { select: { tasks: true } },
  questionnaire: { select: { id: true } },
} satisfies Prisma.JobSelect;

type ActiveJob = Prisma.JobGetPayload<{ select: typeof activeJobSelect }>;
type EventOf<Type extends WebBuilderEventType> = Extract<
  WebBuilderEvent,
  { event_type: Type }
>;
type ProgressEvent = EventOf<
  | WebBuilderEventType.TASK_EVENT
  | WebBuilderEventType.ACTION_EVENT
  | WebBuilderEventType.MESSAGE_EVENT
>;

interface ProgressUpdate {
  job: Prisma.JobUpdateManyMutationInput;
  message: Prisma.WebBuilderMessageUpdateInput;
}

/** Maps an event to the fields it changes; both are empty when nothing visible changed. */
const buildProgressUpdate = (
  job: ActiveJob,
  event: ProgressEvent,
): ProgressUpdate => {
  const update: ProgressUpdate = { job: {}, message: {} };
  if (job.status !== JobStatus.RUNNING) update.job.status = JobStatus.RUNNING;

  if (event.event_type === WebBuilderEventType.TASK_EVENT) {
    const savedTasks = webBuilderTasksConverter(job.webBuilderMessage?.tasks);
    if (job.stage !== WebBuilderStage.TASKS) {
      update.job.stage = WebBuilderStage.TASKS;
    }
    if (!isSameTasks(savedTasks, event.task_list)) {
      update.message.tasks = event.task_list;
    }
    return update;
  }

  if (event.stage && job.stage !== event.stage) update.job.stage = event.stage;
  if (event.event_type === WebBuilderEventType.MESSAGE_EVENT) {
    update.message.content = event.message;
  }
  return update;
};

const isSameTasks = (a: WebBuilderTask[], b: WebBuilderTask[]): boolean =>
  a.length === b.length &&
  a.every(
    (task, i) =>
      task.id === b[i].id &&
      task.name === b[i].name &&
      task.state === b[i].state,
  );

/** Saves the questions of a job. Returns false when nothing changed. */
const openQuestionnaire = async (
  job: ActiveJob,
  event: EventOf<WebBuilderEventType.QUESTIONNAIRE_EVENT>,
): Promise<boolean> => {
  // A redelivered event must not reopen questions that were already answered.
  if (job.questionnaire?.id === event.questionnaire_id) return false;

  const questions: WebBuilderQuestion[] = event.questions.map((q) => ({
    id: q.question_id,
    question: q.question,
    options: q.options,
    allowCustom: q.allow_custom,
  }));
  const data = {
    id: event.questionnaire_id,
    questions: questions as unknown as Prisma.InputJsonValue,
    expiresAt: new Date(
      event.timestamp.getTime() + event.timeout_seconds * 1000,
    ),
  };
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.job.updateMany({
      where: { id: job.id, status: { in: ACTIVE_JOB_STATUSES } },
      data: { status: JobStatus.WAITING, lastEventAt: new Date() },
    });
    if (count === 0) return false;
    await tx.webBuilderQuestionnaire.upsert({
      where: { jobId: job.id },
      create: { ...data, jobId: job.id },
      update: { ...data, answers: Prisma.DbNull },
    });
    return true;
  });
};

/** Marks the store initialized and hands the same message over to the first develop job. */
const continueWithDevelopJob = async (initJob: ActiveJob): Promise<void> => {
  const { id: initJobId, storeId } = initJob;

  const job = await prisma.$transaction(async (tx) => {
    if (!(await finishJob(tx, initJobId, { status: JobStatus.COMPLETED })))
      return null;

    const developJob = await createJob(
      tx,
      storeId,
      JobType.WEB_BUILDER_STORE_DEVELOP,
      webBuilderJobPayloadConverter(initJob.payload),
    );
    await tx.webBuilderMessage.update({
      where: { jobId: initJobId },
      data: { jobId: developJob.id },
    });
    await tx.webBuilderSession.update({
      where: { storeId },
      data: { activeJobId: developJob.id },
    });
    await tx.store.update({
      where: { id: storeId },
      data: { isWebStoreInitialized: true },
    });
    await tx.webStore.update({
      where: { storeId },
      data: { initializedAt: new Date() },
    });
    return developJob;
  });
  if (!job) return;

  await emitWebBuilderJob(storeId, job.id);
  await dispatchWebBuilderJob(job);
};

/** Adds one LLM call to the message and session totals, even if the job already ended. */
const recordTokenUsage = async (
  event: EventOf<WebBuilderEventType.USAGE_EVENT>,
): Promise<void> => {
  const message = await prisma.webBuilderMessage.findUnique({
    where: { jobId: event.job_id },
    select: { id: true, sessionId: true },
  });
  if (!message) return;

  await prisma.$transaction([
    prisma.webBuilderMessage.update({
      where: { id: message.id },
      data: {
        inputTokens: { increment: event.input_tokens },
        outputTokens: { increment: event.output_tokens },
        totalTokens: { increment: event.total_tokens },
      },
    }),
    prisma.webBuilderSession.update({
      where: { id: message.sessionId },
      data: { contextLength: { increment: event.total_tokens } },
    }),
    prisma.job.update({
      where: { id: event.job_id },
      data: { lastEventAt: new Date() },
    }),
  ]);
};

export const handleWebBuilderEvent = async (
  event: WebBuilderEvent,
): Promise<void> => {
  const jobId = event.job_id;

  if (event.event_type === WebBuilderEventType.USAGE_EVENT) {
    await recordTokenUsage(event);
    return;
  }

  // Covers single tool failures and attempts that will be retried; only a failed
  // end_event is final.
  if (event.event_type === WebBuilderEventType.ERROR_EVENT) {
    log.warn(`[Web Builder] Job ${jobId} reported an error: ${event.error}`);
    await prisma.job.updateMany({
      where: { id: jobId, status: { in: ACTIVE_JOB_STATUSES } },
      data: { lastEventAt: new Date() },
    });
    return;
  }

  const job = await prisma.job.findFirst({
    where: { id: jobId, status: { in: ACTIVE_JOB_STATUSES } },
    select: activeJobSelect,
  });
  if (!job) return;
  const { storeId } = job;

  if (event.event_type === WebBuilderEventType.END_EVENT) {
    const isCompleted = event.status === WebBuilderTaskState.COMPLETED;
    if (isCompleted && job.type === JobType.WEB_BUILDER_STORE_INIT) {
      await continueWithDevelopJob(job);
      return;
    }
    if (!isCompleted) {
      await failWebBuilderJob(
        storeId,
        jobId,
        JobErrorCode.WORKER_FAILED,
        event.message,
      );
      return;
    }
    if (await completeWebBuilderJob(storeId, jobId)) {
      await startWebStorePreview(storeId);
    }
    return;
  }

  if (event.event_type === WebBuilderEventType.QUESTIONNAIRE_EVENT) {
    if (await openQuestionnaire(job, event)) {
      await emitWebBuilderJob(storeId, jobId);
    }
    return;
  }

  const update = buildProgressUpdate(job, event);
  const hasMessageUpdate = Object.keys(update.message).length > 0;
  const isVisible = hasMessageUpdate || Object.keys(update.job).length > 0;
  const isUpdated = await prisma.$transaction(async (tx) => {
    const { count } = await tx.job.updateMany({
      where: { id: jobId, status: { in: ACTIVE_JOB_STATUSES } },
      data: { ...update.job, lastEventAt: new Date() },
    });
    if (count === 0) return false;
    if (hasMessageUpdate) {
      await tx.webBuilderMessage.update({
        where: { jobId },
        data: update.message,
      });
    }
    return true;
  });
  if (isUpdated && isVisible) await emitWebBuilderJob(storeId, jobId);
};
