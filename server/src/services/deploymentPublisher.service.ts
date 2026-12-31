import { env } from "../configs/env";
import { DeploymentJobType } from "../enums/deployment.enum";
import { assertQueueTriplet, createQueuePublisher } from "../lib/rabbit";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

const publish = createQueuePublisher((channel) =>
  assertQueueTriplet(channel, env.DEPLOYMENT_JOB_QUEUE),
);

export async function publishPreviewJob(
  type: DeploymentJobType,
  jobId: string,
  storeId: string,
  storeKey: string,
): Promise<void> {
  await publish(env.DEPLOYMENT_JOB_QUEUE, {
    job_id: jobId,
    store_id: storeId,
    type,
    payload: { store_key: storeKey },
  });
  log.info(`[Deployment Publisher] Queued: ${type} job:${jobId}`);
}
