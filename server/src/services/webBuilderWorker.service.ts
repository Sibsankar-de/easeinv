import { ConfirmChannel, ConsumeMessage } from "amqplib";
import { env } from "../configs/env";
import { createConfirmChannel } from "../lib/rabbit";
import {
  WebBuilderEvent,
  webBuilderEventSchema,
} from "../schemas/webBuilder.schema";
import { createModuleLogger } from "../utils/logger";
import { withRetry } from "../utils/retry";
import { handleWebBuilderEvent } from "./webBuilderEvent.service";

const log = createModuleLogger(import.meta.url);

const QUEUE = env.WEB_BUILDER_EVENT_QUEUE;
const DLQ = `${QUEUE}_dlq`;
const PREFETCH = 20;
const RECONNECT_DELAY_MS = 5000;

/** Tail of the pending work per job: jobs run in parallel, events of one job in order. */
const jobChains = new Map<string, Promise<void>>();

const parseEvent = (msg: ConsumeMessage): WebBuilderEvent | null => {
  try {
    return webBuilderEventSchema.parse(JSON.parse(msg.content.toString()));
  } catch (err) {
    log.error(`[Web Builder Worker] Invalid event: ${err}`);
    return null;
  }
};

async function processMessage(
  channel: ConfirmChannel,
  msg: ConsumeMessage,
  event: WebBuilderEvent | null,
): Promise<void> {
  try {
    if (event) {
      // The queue has no DLX and a requeue would break event order, so retry in place.
      await withRetry(() => handleWebBuilderEvent(event), {
        retries: 3,
        delay: 1000,
      });
    } else {
      channel.sendToQueue(DLQ, msg.content, { persistent: true });
    }
  } catch (err) {
    log.error(`[Web Builder Worker] Moving event to DLQ: ${err}`);
    channel.sendToQueue(DLQ, msg.content, {
      persistent: true,
      headers: { "x-original-error": String(err) },
    });
  }
  channel.ack(msg);
}

function enqueueMessage(channel: ConfirmChannel, msg: ConsumeMessage): void {
  const event = parseEvent(msg);
  const key = event?.job_id ?? "invalid";
  const chain = (jobChains.get(key) ?? Promise.resolve())
    .then(() => processMessage(channel, msg, event))
    .catch((err) => {
      // The channel closed mid-flight; RabbitMQ redelivers the unacked event.
      log.warn(`[Web Builder Worker] Could not settle event: ${err}`);
    })
    .finally(() => {
      if (jobChains.get(key) === chain) jobChains.delete(key);
    });
  jobChains.set(key, chain);
}

async function consume(): Promise<void> {
  const channel = await createConfirmChannel();
  channel.on("error", (err: Error) => {
    log.error(`[Web Builder Worker] Channel error: ${err}`);
  });
  channel.on("close", scheduleRestart);

  await channel.assertQueue(QUEUE, { durable: true });
  await channel.assertQueue(DLQ, { durable: true });
  await channel.prefetch(PREFETCH);
  await channel.consume(QUEUE, (msg) => {
    if (msg) enqueueMessage(channel, msg);
  });
  log.info("Web builder event consumer started...");
}

function scheduleRestart(): void {
  setTimeout(startWebBuilderEventWorker, RECONNECT_DELAY_MS);
}

export function startWebBuilderEventWorker(): void {
  consume().catch((err) => {
    log.error(`[Web Builder Worker] Failed to start: ${err}`);
    scheduleRestart();
  });
}
