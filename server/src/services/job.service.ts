import { Job, JobStatus, JobType, Prisma } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { prisma } from "../lib/prisma";
import { JobError } from "../schemas/job.schema";
import { ApiError } from "../utils/apiErrorHandler";

const HOUR_MS = 60 * 60 * 1000;

const JOB_SETTINGS: Record<JobType, { expiryMs: number; maxRetries: number }> =
  {
    // The expiry must outlast the wait for the owner's answers, because retries check it too.
    [JobType.WEB_BUILDER_STORE_INIT]: { expiryMs: 24 * HOUR_MS, maxRetries: 3 },
    [JobType.WEB_BUILDER_STORE_DEVELOP]: {
      expiryMs: 24 * HOUR_MS,
      maxRetries: 3,
    },
  };
const JOB_IDLE_TIMEOUT_MS = 2 * HOUR_MS;
const ANSWER_GRACE_MS = HOUR_MS;

export const ACTIVE_JOB_STATUSES: JobStatus[] = [
  JobStatus.PENDING,
  JobStatus.RUNNING,
  JobStatus.WAITING,
];

export type JobOutcome =
  | { status: typeof JobStatus.COMPLETED; result?: Prisma.InputJsonObject }
  | { status: typeof JobStatus.FAILED; error: JobError };

export const createJob = (
  tx: Prisma.TransactionClient,
  storeId: string,
  type: JobType,
  payload: Prisma.InputJsonObject,
): Promise<Job> => {
  const { expiryMs, maxRetries } = JOB_SETTINGS[type];
  return tx.job.create({
    data: {
      storeId,
      type,
      payload,
      maxRetries,
      expiresAt: new Date(Date.now() + expiryMs),
    },
  });
};

/**
 * Marks a job as running when its worker picks it up, which happens again on each retry.
 * Refuses a job that ended, so that the worker does not run it.
 */
export const startJob = async (
  jobId: string,
  retryCount: number,
): Promise<Pick<Job, "id" | "storeId" | "status">> => {
  const now = new Date();
  await prisma.job.updateMany({
    where: {
      id: jobId,
      OR: [
        { status: JobStatus.PENDING },
        {
          status: JobStatus.WAITING,
          questionnaire: { expiresAt: { lte: now } },
        },
      ],
    },
    data: { status: JobStatus.RUNNING },
  });

  const [job] = await prisma.job.updateManyAndReturn({
    where: { id: jobId, status: { in: ACTIVE_JOB_STATUSES } },
    data: { retryCount, lastEventAt: now },
    select: { id: true, storeId: true, status: true },
  });
  if (!job) {
    throw new ApiError(StatusCodes.CONFLICT, "This job is no longer active.");
  }
  return job;
};

/** Ends an active job. Returns false if it already ended. */
export const finishJob = async (
  tx: Prisma.TransactionClient,
  jobId: string,
  outcome: JobOutcome,
): Promise<boolean> => {
  const { count } = await tx.job.updateMany({
    where: { id: jobId, status: { in: ACTIVE_JOB_STATUSES } },
    data: { ...outcome, lastEventAt: new Date() },
  });
  return count > 0;
};

/** Tells whether the worker of an active job died without reporting a result. */
export const isJobStale = async (jobId: string): Promise<boolean> => {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: {
      status: true,
      expiresAt: true,
      lastEventAt: true,
      questionnaire: { select: { expiresAt: true } },
    },
  });
  if (!job) return false;

  if (job.status === JobStatus.WAITING && job.questionnaire) {
    return (
      Date.now() >= job.questionnaire.expiresAt.getTime() + ANSWER_GRACE_MS
    );
  }
  // A queued job can still start until it expires, so a second one must not be accepted.
  if (job.status === JobStatus.PENDING) {
    return Date.now() >= job.expiresAt.getTime();
  }
  return Date.now() >= job.lastEventAt.getTime() + JOB_IDLE_TIMEOUT_MS;
};
