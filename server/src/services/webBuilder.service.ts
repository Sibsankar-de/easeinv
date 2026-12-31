import {
  Job,
  JobStatus,
  JobType,
  Prisma,
  WebBuilderMessageRole,
} from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { ManagerLevelRoles } from "../constants/userStoreRoles";
import {
  jobErrorConverter,
  webBuilderJobPayloadConverter,
  webBuilderJobResultConverter,
} from "../converters/job.converter";
import {
  toWebBuilderMessageDto,
  toWebStorePreviewDto,
  WebBuilderJobDto,
  WebBuilderMessagePageDto,
  webBuilderMessageSelect,
  WebBuilderMessageWithJob,
  WebBuilderQuestion,
  WebBuilderStateDto,
} from "../dto/webBuilder.dto";
import { JobErrorCode } from "../enums/job.enum";
import { SocketEvent } from "../enums/socket.enum";
import { prisma } from "../lib/prisma";
import { emitToUser } from "../lib/socket";
import { SubmitWebBuilderAnswersDTO } from "../schemas/webBuilder.schema";
import { ApiError } from "../utils/apiErrorHandler";
import { createModuleLogger } from "../utils/logger";
import { generateSecureToken } from "../utils/token-generator";
import {
  createJob,
  finishJob,
  JobOutcome,
  isJobStale,
  startJob,
} from "./job.service";
import {
  publishWebBuilderAnswers,
  publishWebBuilderJob,
} from "./webBuilderPublisher.service";

const log = createModuleLogger(import.meta.url);

const MESSAGE_PAGE_SIZE = 20;

const generateWebStoreKey = () => `store_${generateSecureToken(32)}`;

/** Pushes an event to every store member who may use the web builder. */
export const emitToWebBuilderUsers = async (
  storeId: string,
  event: SocketEvent,
  payload: unknown,
): Promise<void> => {
  const members = await prisma.storeUser.findMany({
    where: { storeId, role: { in: ManagerLevelRoles } },
    select: { userId: true },
  });
  members.forEach(({ userId }) => emitToUser(userId, event, payload));
};

export const emitWebBuilderMessages = async (
  storeId: string,
  messages: WebBuilderMessageWithJob[],
): Promise<void> => {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      isWebStoreInitialized: true,
      webBuilderSession: { select: { contextLength: true } },
    },
  });
  if (!store) return;

  await emitToWebBuilderUsers(storeId, SocketEvent.WEB_BUILDER_MESSAGES, {
    storeId,
    isInitialized: store.isWebStoreInitialized,
    contextLength: store.webBuilderSession?.contextLength ?? 0,
    messages: messages.map(toWebBuilderMessageDto),
  });
};

/** Sends the message of a job to the users of the web builder. */
export const emitWebBuilderJob = async (
  storeId: string,
  jobId: string,
): Promise<void> => {
  const message = await prisma.webBuilderMessage.findUnique({
    where: { jobId },
    select: webBuilderMessageSelect,
  });
  if (message) await emitWebBuilderMessages(storeId, [message]);
};

/** Ends an active job and releases the session lock. Returns false if it already ended. */
const endWebBuilderJob = async (
  storeId: string,
  jobId: string,
  buildOutcome: (tx: Prisma.TransactionClient) => Promise<JobOutcome>,
): Promise<boolean> => {
  const isEnded = await prisma.$transaction(async (tx) => {
    if (!(await finishJob(tx, jobId, await buildOutcome(tx)))) return false;
    await tx.webBuilderSession.updateMany({
      where: { activeJobId: jobId },
      data: { activeJobId: null },
    });
    return true;
  });
  if (isEnded) await emitWebBuilderJob(storeId, jobId);
  return isEnded;
};

export const completeWebBuilderJob = (
  storeId: string,
  jobId: string,
): Promise<boolean> =>
  endWebBuilderJob(storeId, jobId, async (tx) => {
    const { content, ...output } = await tx.webBuilderMessage.findUniqueOrThrow(
      {
        where: { jobId },
        select: {
          content: true,
          tasks: true,
          inputTokens: true,
          outputTokens: true,
          totalTokens: true,
        },
      },
    );
    return {
      status: JobStatus.COMPLETED,
      result: webBuilderJobResultConverter({ message: content, ...output }),
    };
  });

export const failWebBuilderJob = (
  storeId: string,
  jobId: string,
  code: JobErrorCode,
  message: string,
): Promise<boolean> =>
  endWebBuilderJob(storeId, jobId, async () => ({
    status: JobStatus.FAILED,
    error: jobErrorConverter({ code, message }),
  }));

export const startWebBuilderJob = async (
  jobId: string,
  retryCount: number,
): Promise<{ jobId: string; status: JobStatus }> => {
  const { storeId, status } = await startJob(jobId, retryCount);
  await emitWebBuilderJob(storeId, jobId);
  return { jobId, status };
};

/** Frees a session whose worker died without reporting a result. */
const releaseStaleJob = async (storeId: string): Promise<void> => {
  const session = await prisma.webBuilderSession.findUnique({
    where: { storeId },
    select: { activeJobId: true },
  });
  if (!session?.activeJobId || !(await isJobStale(session.activeJobId))) return;

  await failWebBuilderJob(
    storeId,
    session.activeJobId,
    JobErrorCode.TIMED_OUT,
    "Job timed out without a result",
  );
};

/** Publishes a registered job, failing it (and unlocking the session) if the broker is down. */
export const dispatchWebBuilderJob = async (job: Job): Promise<boolean> => {
  try {
    await publishWebBuilderJob(job);
    return true;
  } catch (error) {
    log.error(`[Web Builder] Failed to publish job ${job.id}: ${error}`);
    await failWebBuilderJob(
      job.storeId,
      job.id,
      JobErrorCode.QUEUE_UNAVAILABLE,
      "Job could not be queued",
    );
    return false;
  }
};

const submitJob = async (
  storeId: string,
  type: JobType,
  prompt: string,
): Promise<WebBuilderJobDto> => {
  await releaseStaleJob(storeId);
  const session = await prisma.webBuilderSession.upsert({
    where: { storeId },
    create: { storeId },
    update: {},
    select: { id: true },
  });

  const now = Date.now();

  const { job, messages } = await prisma.$transaction(async (tx) => {
    const job = await createJob(
      tx,
      storeId,
      type,
      webBuilderJobPayloadConverter({ prompt }),
    );
    const { count } = await tx.webBuilderSession.updateMany({
      where: { id: session.id, activeJobId: null },
      data: { activeJobId: job.id },
    });
    if (count === 0) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        "Please wait until the current request is completed.",
      );
    }

    const store = await tx.store.findUniqueOrThrow({
      where: { id: storeId },
      select: { isWebStoreInitialized: true },
    });
    const isInit = type === JobType.WEB_BUILDER_STORE_INIT;
    if (store.isWebStoreInitialized === isInit) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        isInit
          ? "Your online store is already set up."
          : "Please set up your online store first.",
      );
    }
    if (isInit) {
      await tx.webStore.upsert({
        where: { storeId },
        create: { storeId, storeKey: generateWebStoreKey() },
        update: {},
      });
    }

    const userMessage = await tx.webBuilderMessage.create({
      data: {
        sessionId: session.id,
        role: WebBuilderMessageRole.USER,
        content: prompt,
        createdAt: new Date(now),
      },
      select: webBuilderMessageSelect,
    });
    // History is ordered by createdAt, so the reply must sort after the prompt.
    const agentMessage = await tx.webBuilderMessage.create({
      data: {
        sessionId: session.id,
        role: WebBuilderMessageRole.AGENT,
        jobId: job.id,
        createdAt: new Date(now + 1),
      },
      select: webBuilderMessageSelect,
    });
    return { job, messages: [userMessage, agentMessage] };
  });

  await emitWebBuilderMessages(storeId, messages);

  const isQueued = await dispatchWebBuilderJob(job);
  if (!isQueued) {
    throw new ApiError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "Your request could not be sent right now. Please try again.",
    );
  }

  return {
    jobId: job.id,
    status: job.status,
    messages: messages.map(toWebBuilderMessageDto),
  };
};

export const initWebStore = (storeId: string, requirements: string) =>
  submitJob(storeId, JobType.WEB_BUILDER_STORE_INIT, requirements);

export const submitWebBuilderMessage = (storeId: string, message: string) =>
  submitJob(storeId, JobType.WEB_BUILDER_STORE_DEVELOP, message);

/** One page of messages, oldest first. Starts at the latest, or before `cursor`. */
export const getWebBuilderMessages = async (
  storeId: string,
  cursor?: string,
): Promise<WebBuilderMessagePageDto> => {
  const rows = await prisma.webBuilderMessage.findMany({
    where: { session: { storeId } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MESSAGE_PAGE_SIZE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    select: webBuilderMessageSelect,
  });
  const messages = rows
    .slice(0, MESSAGE_PAGE_SIZE)
    .reverse()
    .map(toWebBuilderMessageDto);

  return {
    messages,
    nextCursor: rows.length > MESSAGE_PAGE_SIZE ? messages[0].id : null,
  };
};

export const getWebBuilderState = async (
  storeId: string,
): Promise<WebBuilderStateDto> => {
  await releaseStaleJob(storeId);
  const [store, page] = await Promise.all([
    prisma.store.findUniqueOrThrow({
      where: { id: storeId },
      select: {
        isWebStoreInitialized: true,
        webBuilderSession: { select: { contextLength: true } },
        webStore: {
          select: { previewStatus: true, previewUrl: true, updatedAt: true },
        },
      },
    }),
    getWebBuilderMessages(storeId),
  ]);

  return {
    isInitialized: store.isWebStoreInitialized,
    contextLength: store.webBuilderSession?.contextLength ?? 0,
    preview: store.webStore && toWebStorePreviewDto(store.webStore),
    ...page,
  };
};

const assertAnswersMatch = (
  questions: WebBuilderQuestion[],
  answers: SubmitWebBuilderAnswersDTO["answers"],
): void => {
  const answerMap = new Map(answers.map((a) => [a.questionId, a.answer]));
  const isValid =
    answers.length === questions.length &&
    questions.every((question) => {
      const answer = answerMap.get(question.id);
      return (
        answer !== undefined &&
        (question.allowCustom ||
          question.options.some((option) => option.trim() === answer))
      );
    });
  if (!isValid) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "Please answer every question with a valid choice.",
    );
  }
};

export const submitWebBuilderAnswers = async (
  storeId: string,
  jobId: string,
  { questionnaireId, answers }: SubmitWebBuilderAnswersDTO,
): Promise<WebBuilderJobDto> => {
  const job = await prisma.job.findFirst({
    where: { id: jobId, storeId },
    select: { questionnaire: { select: { id: true, questions: true } } },
  });
  if (!job) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Job not found.");
  }

  const closedError = new ApiError(
    StatusCodes.CONFLICT,
    "These questions are no longer open.",
  );
  if (job.questionnaire?.id !== questionnaireId) throw closedError;
  assertAnswersMatch(
    job.questionnaire.questions as unknown as WebBuilderQuestion[],
    answers,
  );

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.job.updateMany({
      where: {
        id: jobId,
        status: JobStatus.WAITING,
        questionnaire: { id: questionnaireId, expiresAt: { gt: new Date() } },
      },
      data: { status: JobStatus.RUNNING, lastEventAt: new Date() },
    });
    if (count === 0) throw closedError;
    await tx.webBuilderQuestionnaire.update({
      where: { id: questionnaireId },
      data: { answers },
    });
  });

  try {
    await publishWebBuilderAnswers(jobId, answers);
  } catch (error) {
    log.error(`[Web Builder] Failed to publish answers ${jobId}: ${error}`);
    await prisma.$transaction([
      prisma.webBuilderQuestionnaire.update({
        where: { id: questionnaireId },
        data: { answers: Prisma.DbNull },
      }),
      prisma.job.updateMany({
        where: { id: jobId, status: JobStatus.RUNNING },
        data: { status: JobStatus.WAITING },
      }),
    ]);
    throw new ApiError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "Your answers could not be sent. Please try again.",
    );
  }

  const message = await prisma.webBuilderMessage.findUniqueOrThrow({
    where: { jobId },
    select: webBuilderMessageSelect,
  });
  await emitWebBuilderMessages(storeId, [message]);
  const dto = toWebBuilderMessageDto(message);
  return { jobId, status: dto.status, messages: [dto] };
};
