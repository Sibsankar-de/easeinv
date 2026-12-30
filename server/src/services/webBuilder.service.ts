import { randomUUID } from "crypto";
import {
  Prisma,
  WebBuilderJobType,
  WebBuilderMessage,
  WebBuilderMessageRole,
  WebBuilderMessageStatus,
} from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { ManagerLevelRoles } from "../constants/userStoreRoles";
import {
  toWebBuilderMessageDto,
  toWebStorePreviewDto,
  WebBuilderJobDto,
  WebBuilderMessagePageDto,
  WebBuilderQuestion,
  WebBuilderStateDto,
} from "../dto/webBuilder.dto";
import { SocketEvent } from "../enums/socket.enum";
import { prisma } from "../lib/prisma";
import { emitToUser } from "../lib/socket";
import { SubmitWebBuilderAnswersDTO } from "../schemas/webBuilder.schema";
import { ApiError } from "../utils/apiErrorHandler";
import { createModuleLogger } from "../utils/logger";
import { generateSecureToken } from "../utils/token-generator";
import {
  publishWebBuilderAnswers,
  publishWebBuilderJob,
} from "./webBuilderPublisher.service";

const log = createModuleLogger(import.meta.url);

const MESSAGE_PAGE_SIZE = 20;
const JOB_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const ANSWER_GRACE_MS = 60 * 60 * 1000;

export const ACTIVE_JOB_STATUSES: WebBuilderMessageStatus[] = [
  WebBuilderMessageStatus.PENDING,
  WebBuilderMessageStatus.RUNNING,
  WebBuilderMessageStatus.WAITING_FOR_ANSWER,
];

const generateWebStoreKey = () => `store_${generateSecureToken(32)}`;

const getJobExpiry = () => new Date(Date.now() + JOB_IDLE_TIMEOUT_MS);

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
  messages: WebBuilderMessage[],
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

type FinishedJobStatus = Extract<
  WebBuilderMessageStatus,
  "COMPLETED" | "FAILED"
>;

/** Ends an active job and releases the session lock. Returns null if it already ended. */
export const finishWebBuilderJob = async (
  jobId: string,
  status: FinishedJobStatus,
  error: string | null = null,
): Promise<WebBuilderMessage | null> =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.webBuilderMessage.updateMany({
      where: { jobId, status: { in: ACTIVE_JOB_STATUSES } },
      data: { status, error, lastEventAt: new Date() },
    });
    if (count === 0) return null;

    await tx.webBuilderSession.updateMany({
      where: { activeJobId: jobId },
      data: { activeJobId: null },
    });
    return tx.webBuilderMessage.findUnique({ where: { jobId } });
  });

/** Frees a session whose worker died without reporting a result. */
const releaseStaleJob = async (storeId: string): Promise<void> => {
  const session = await prisma.webBuilderSession.findUnique({
    where: { storeId },
    select: { activeJobId: true },
  });
  if (!session?.activeJobId) return;

  const message = await prisma.webBuilderMessage.findUnique({
    where: { jobId: session.activeJobId },
    select: { status: true, lastEventAt: true, questionsExpiresAt: true },
  });
  if (!message) return;

  const isWaiting =
    message.status === WebBuilderMessageStatus.WAITING_FOR_ANSWER;
  const deadline =
    isWaiting && message.questionsExpiresAt
      ? message.questionsExpiresAt.getTime() + ANSWER_GRACE_MS
      : message.lastEventAt.getTime() + JOB_IDLE_TIMEOUT_MS;
  if (Date.now() < deadline) return;

  const failed = await finishWebBuilderJob(
    session.activeJobId,
    WebBuilderMessageStatus.FAILED,
    "Job timed out without a result",
  );
  if (failed) await emitWebBuilderMessages(storeId, [failed]);
};

/** Publishes a registered job, failing it (and unlocking the session) if the broker is down. */
export const dispatchWebBuilderJob = async (
  storeId: string,
  jobId: string,
  type: WebBuilderJobType,
  prompt: string,
): Promise<boolean> => {
  try {
    await publishWebBuilderJob({
      jobId,
      storeId,
      type,
      prompt,
      expiry: getJobExpiry(),
    });
    return true;
  } catch (error) {
    log.error(`[Web Builder] Failed to publish job ${jobId}: ${error}`);
    const failed = await finishWebBuilderJob(
      jobId,
      WebBuilderMessageStatus.FAILED,
      "Job could not be queued",
    );
    if (failed) await emitWebBuilderMessages(storeId, [failed]);
    return false;
  }
};

const submitJob = async (
  storeId: string,
  type: WebBuilderJobType,
  prompt: string,
): Promise<WebBuilderJobDto> => {
  await releaseStaleJob(storeId);
  const session = await prisma.webBuilderSession.upsert({
    where: { storeId },
    create: { storeId },
    update: {},
    select: { id: true },
  });

  const jobId = randomUUID();
  const now = Date.now();

  const messages = await prisma.$transaction(async (tx) => {
    const { count } = await tx.webBuilderSession.updateMany({
      where: { id: session.id, activeJobId: null },
      data: { activeJobId: jobId },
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
    const isInit = type === WebBuilderJobType.WEB_BUILDER_STORE_INIT;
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
    });
    // History is ordered by createdAt, so the reply must sort after the prompt.
    const agentMessage = await tx.webBuilderMessage.create({
      data: {
        sessionId: session.id,
        role: WebBuilderMessageRole.AGENT,
        status: WebBuilderMessageStatus.PENDING,
        jobId,
        jobType: type,
        createdAt: new Date(now + 1),
      },
    });
    return [userMessage, agentMessage];
  });

  await emitWebBuilderMessages(storeId, messages);

  const isQueued = await dispatchWebBuilderJob(storeId, jobId, type, prompt);
  if (!isQueued) {
    throw new ApiError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "Your request could not be sent right now. Please try again.",
    );
  }

  return {
    jobId,
    status: WebBuilderMessageStatus.PENDING,
    messages: messages.map(toWebBuilderMessageDto),
  };
};

export const initWebStore = (storeId: string, requirements: string) =>
  submitJob(storeId, WebBuilderJobType.WEB_BUILDER_STORE_INIT, requirements);

export const submitWebBuilderMessage = (storeId: string, message: string) =>
  submitJob(storeId, WebBuilderJobType.WEB_BUILDER_STORE_DEVELOP, message);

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
  const message = await prisma.webBuilderMessage.findFirst({
    where: { jobId, session: { storeId } },
    select: { questionnaireId: true, questions: true },
  });
  if (!message) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Job not found.");
  }

  const openQuestionnaire = {
    jobId,
    questionnaireId,
    status: WebBuilderMessageStatus.WAITING_FOR_ANSWER,
    questionsExpiresAt: { gt: new Date() },
  };
  const closedError = new ApiError(
    StatusCodes.CONFLICT,
    "These questions are no longer open.",
  );
  if (message.questionnaireId !== questionnaireId) throw closedError;
  assertAnswersMatch(
    message.questions as unknown as WebBuilderQuestion[],
    answers,
  );

  const { count } = await prisma.webBuilderMessage.updateMany({
    where: openQuestionnaire,
    data: {
      answers,
      status: WebBuilderMessageStatus.RUNNING,
      lastEventAt: new Date(),
    },
  });
  if (count === 0) throw closedError;

  try {
    await publishWebBuilderAnswers(jobId, answers);
  } catch (error) {
    log.error(`[Web Builder] Failed to publish answers ${jobId}: ${error}`);
    await prisma.webBuilderMessage.updateMany({
      where: {
        jobId,
        questionnaireId,
        status: WebBuilderMessageStatus.RUNNING,
      },
      data: {
        answers: Prisma.DbNull,
        status: WebBuilderMessageStatus.WAITING_FOR_ANSWER,
      },
    });
    throw new ApiError(
      StatusCodes.SERVICE_UNAVAILABLE,
      "Your answers could not be sent. Please try again.",
    );
  }

  const updated = await prisma.webBuilderMessage.findUniqueOrThrow({
    where: { jobId },
  });
  await emitWebBuilderMessages(storeId, [updated]);
  return {
    jobId,
    status: updated.status,
    messages: [toWebBuilderMessageDto(updated)],
  };
};
