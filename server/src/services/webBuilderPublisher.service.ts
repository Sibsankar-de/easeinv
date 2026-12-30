import { ConfirmChannel } from "amqplib";
import { WebBuilderJobType } from "@prisma/client";
import { env } from "../configs/env";
import { WebBuilderAnswer } from "../dto/webBuilder.dto";
import { assertQueueTriplet, createConfirmChannel } from "../lib/rabbit";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

export interface WebBuilderJob {
  jobId: string;
  storeId: string;
  type: WebBuilderJobType;
  prompt: string;
  expiry: Date;
}

let channelPromise: Promise<ConfirmChannel> | null = null;

async function openPublisherChannel(): Promise<ConfirmChannel> {
  const channel = await createConfirmChannel();
  channel.on("error", (err: Error) => {
    log.error(`[Web Builder Publisher] Channel error: ${err}`);
  });
  channel.on("close", () => {
    channelPromise = null;
  });
  await assertQueueTriplet(channel, env.WEB_BUILDER_JOB_QUEUE);
  await channel.assertQueue(env.WEB_BUILDER_USER_EVENT_QUEUE, {
    durable: true,
  });
  return channel;
}

async function publish(queue: string, payload: unknown): Promise<void> {
  channelPromise ??= openPublisherChannel().catch((err) => {
    channelPromise = null;
    throw err;
  });
  const channel = await channelPromise;
  channel.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), {
    persistent: true,
    contentType: "application/json",
  });
  await channel.waitForConfirms();
}

export async function publishWebBuilderJob(job: WebBuilderJob): Promise<void> {
  await publish(env.WEB_BUILDER_JOB_QUEUE, {
    job_id: job.jobId,
    store_id: job.storeId,
    type: job.type,
    expiry: job.expiry.toISOString(),
    payload: { prompt: job.prompt },
  });
  log.info(`[Web Builder Publisher] Queued: ${job.type} job:${job.jobId}`);
}

export async function publishWebBuilderAnswers(
  jobId: string,
  answers: WebBuilderAnswer[],
): Promise<void> {
  await publish(env.WEB_BUILDER_USER_EVENT_QUEUE, {
    event_type: "question_answer",
    job_id: jobId,
    answers: answers.map(({ questionId, answer }) => ({
      question_id: questionId,
      answer,
    })),
  });
}
