import { env } from "../configs/env";
import { createEventConsumer } from "../lib/eventConsumer";
import { webBuilderEventSchema } from "../schemas/webBuilder.schema";
import { handleWebBuilderEvent } from "./webBuilderEvent.service";

export const startWebBuilderEventWorker = createEventConsumer({
  name: "Web Builder Worker",
  queue: env.WEB_BUILDER_EVENT_QUEUE,
  schema: webBuilderEventSchema,
  getOrderKey: (event) => event.job_id,
  handle: handleWebBuilderEvent,
});
