import { WebBuilderJobType } from "@prisma/client";
import { env } from "../configs/env";
import { WebBuilderAnswer } from "../dto/webBuilder.dto";
import { WebBuilderUserEventType } from "../enums/webBuilder.enum";
import { assertQueueTriplet, createQueuePublisher } from "../lib/rabbit";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

export interface WebBuilderJob {
  jobId: string;
  storeId: string;
  type: WebBuilderJobType;
  prompt: string;
  expiry: Date;
}

const publish = createQueuePublisher(async (channel) => {
  await assertQueueTriplet(channel, env.WEB_BUILDER_JOB_QUEUE);
  await channel.assertQueue(env.WEB_BUILDER_USER_EVENT_QUEUE, {
    durable: true,
  });
});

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
    event_type: WebBuilderUserEventType.QUESTION_ANSWER,
    job_id: jobId,
    answers: answers.map(({ questionId, answer }) => ({
      question_id: questionId,
      answer,
    })),
  });
}
