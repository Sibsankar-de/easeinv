import { env } from "../configs/env";
import { createEventConsumer } from "../lib/eventConsumer";
import { deploymentEventSchema } from "../schemas/deployment.schema";
import { handleDeploymentEvent } from "./webStorePreview.service";

export const startDeploymentEventWorker = createEventConsumer({
  name: "Deployment Worker",
  queue: env.DEPLOYMENT_EVENT_QUEUE,
  schema: deploymentEventSchema,
  // A sync event covers every store, so it must stay in order with all other events.
  getOrderKey: () => "deployment",
  handle: handleDeploymentEvent,
});
