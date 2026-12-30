import { randomUUID } from "crypto";
import {
  Prisma,
  WebBuilderJobType,
  WebBuilderMessage,
  WebBuilderMessageRole,
  WebBuilderMessageStatus,
} from "@prisma/client";
import { WebBuilderQuestion, WebBuilderTask } from "../dto/webBuilder.dto";
import {
  WebBuilderEventType,
  WebBuilderStage,
  WebBuilderTaskState,
} from "../enums/webBuilder.enum";
import { prisma } from "../lib/prisma";
import { WebBuilderEvent } from "../schemas/webBuilder.schema";
import { createModuleLogger } from "../utils/logger";
import {
  ACTIVE_JOB_STATUSES,
  dispatchWebBuilderJob,
  emitWebBuilderMessages,
  finishWebBuilderJob,
} from "./webBuilder.service";
import { startWebStorePreview } from "./webStorePreview.service";

const log = createModuleLogger(import.meta.url);

type ProgressEvent = Exclude<
  WebBuilderEvent,
  {
    event_type:
      | WebBuilderEventType.USAGE_EVENT
      | WebBuilderEventType.END_EVENT
      | WebBuilderEventType.ERROR_EVENT;
  }
>;
type UsageEvent = Extract<
  WebBuilderEvent,
  { event_type: WebBuilderEventType.USAGE_EVENT }
>;
type MessageUpdate = Prisma.WebBuilderMessageUpdateManyMutationInput;

/** Maps an event to the message fields it changes; empty when nothing visible changed. */
const buildProgressUpdate = (
  message: WebBuilderMessage,
  event: ProgressEvent,
): MessageUpdate => {
  if (event.event_type === WebBuilderEventType.QUESTIONNAIRE_EVENT) {
    // A redelivered event must not reopen questions that were already answered.
    if (message.questionnaireId === event.questionnaire_id) return {};
    const questions: WebBuilderQuestion[] = event.questions.map((q) => ({
      id: q.question_id,
      question: q.question,
      options: q.options,
      allowCustom: q.allow_custom,
    }));
    return {
      status: WebBuilderMessageStatus.WAITING_FOR_ANSWER,
      questionnaireId: event.questionnaire_id,
      questions: questions as unknown as Prisma.InputJsonValue,
      questionsExpiresAt: new Date(
        event.timestamp.getTime() + event.timeout_seconds * 1000,
      ),
      answers: Prisma.DbNull,
    };
  }

  const update: MessageUpdate = {};
  if (message.status !== WebBuilderMessageStatus.RUNNING) {
    update.status = WebBuilderMessageStatus.RUNNING;
  }

  if (event.event_type === WebBuilderEventType.TASK_EVENT) {
    const tasks: WebBuilderTask[] = event.task_list.map(
      ({ id, name, state }) => ({ id, name, state }),
    );
    if (message.stage !== WebBuilderStage.TASKS) {
      update.stage = WebBuilderStage.TASKS;
    }
    if (!isSameTasks(message.tasks as unknown as WebBuilderTask[], tasks)) {
      update.tasks = tasks as unknown as Prisma.InputJsonValue;
    }
    return update;
  }

  if (event.stage && message.stage !== event.stage) update.stage = event.stage;
  if (
    event.event_type === WebBuilderEventType.MESSAGE_EVENT &&
    event.message !== message.content
  ) {
    update.content = event.message;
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

/** Marks the store initialized and hands the same message over to the first develop job. */
const continueWithDevelopJob = async (
  message: WebBuilderMessage,
  storeId: string,
): Promise<void> => {
  const initJobId = message.jobId as string;
  const jobId = randomUUID();

  const result = await prisma.$transaction(async (tx) => {
    const { count } = await tx.webBuilderMessage.updateMany({
      where: { jobId: initJobId, status: { in: ACTIVE_JOB_STATUSES } },
      data: {
        jobId,
        jobType: WebBuilderJobType.WEB_BUILDER_STORE_DEVELOP,
        status: WebBuilderMessageStatus.PENDING,
        lastEventAt: new Date(),
      },
    });
    if (count === 0) return null;

    await tx.webBuilderSession.update({
      where: { id: message.sessionId },
      data: { activeJobId: jobId },
    });
    await tx.store.update({
      where: { id: storeId },
      data: { isWebStoreInitialized: true },
    });
    await tx.webStore.update({
      where: { storeId },
      data: { initializedAt: new Date() },
    });
    const { content: requirements } =
      await tx.webBuilderMessage.findFirstOrThrow({
        where: {
          sessionId: message.sessionId,
          role: WebBuilderMessageRole.USER,
        },
        orderBy: { createdAt: "desc" },
        select: { content: true },
      });
    const updated = await tx.webBuilderMessage.findUniqueOrThrow({
      where: { jobId },
    });
    return { updated, requirements };
  });
  if (!result) return;

  await emitWebBuilderMessages(storeId, [result.updated]);
  await dispatchWebBuilderJob(
    storeId,
    jobId,
    WebBuilderJobType.WEB_BUILDER_STORE_DEVELOP,
    result.requirements,
  );
};

/** Adds one LLM call to the message and session totals, even if the job already ended. */
const recordTokenUsage = async (event: UsageEvent): Promise<void> => {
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
        lastEventAt: new Date(),
      },
    }),
    prisma.webBuilderSession.update({
      where: { id: message.sessionId },
      data: { contextLength: { increment: event.total_tokens } },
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
    await prisma.webBuilderMessage.updateMany({
      where: { jobId, status: { in: ACTIVE_JOB_STATUSES } },
      data: { lastEventAt: new Date() },
    });
    return;
  }

  const record = await prisma.webBuilderMessage.findFirst({
    where: { jobId, status: { in: ACTIVE_JOB_STATUSES } },
    include: { session: { select: { storeId: true } } },
  });
  if (!record) return;
  const { session, ...message } = record;

  if (event.event_type === WebBuilderEventType.END_EVENT) {
    const isCompleted = event.status === WebBuilderTaskState.COMPLETED;
    if (
      isCompleted &&
      message.jobType === WebBuilderJobType.WEB_BUILDER_STORE_INIT
    ) {
      await continueWithDevelopJob(message, session.storeId);
      return;
    }
    const finished = await finishWebBuilderJob(
      jobId,
      isCompleted
        ? WebBuilderMessageStatus.COMPLETED
        : WebBuilderMessageStatus.FAILED,
      isCompleted ? null : event.message,
    );
    if (!finished) return;
    await emitWebBuilderMessages(session.storeId, [finished]);
    if (isCompleted) await startWebStorePreview(session.storeId);
    return;
  }

  const update = buildProgressUpdate(message, event);
  const { count } = await prisma.webBuilderMessage.updateMany({
    where: { jobId, status: { in: ACTIVE_JOB_STATUSES } },
    data: { ...update, lastEventAt: new Date() },
  });
  if (count === 0 || Object.keys(update).length === 0) return;

  const updated = await prisma.webBuilderMessage.findUnique({
    where: { jobId },
  });
  if (updated) await emitWebBuilderMessages(session.storeId, [updated]);
};
