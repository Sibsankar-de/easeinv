import { ConfirmChannel, ConsumeMessage } from "amqplib";
import { ZodType } from "zod";
import { createModuleLogger } from "../utils/logger";
import { withRetry } from "../utils/retry";
import { createConfirmChannel } from "./rabbit";

const log = createModuleLogger(import.meta.url);

const PREFETCH = 20;
const RECONNECT_DELAY_MS = 5000;

interface EventConsumerOptions<Event> {
  name: string;
  queue: string;
  schema: ZodType<Event>;
  /** Events with the same key are handled in order, others in parallel. */
  getOrderKey: (event: Event) => string;
  handle: (event: Event) => Promise<void>;
}

/** Creates a function that starts consuming a queue and restarts when its channel closes. */
export function createEventConsumer<Event>({
  name,
  queue,
  schema,
  getOrderKey,
  handle,
}: EventConsumerOptions<Event>): () => void {
  const dlq = `${queue}_dlq`;
  /** Tail of the pending work per order key. */
  const chains = new Map<string, Promise<void>>();

  const parseEvent = (msg: ConsumeMessage): Event | null => {
    try {
      return schema.parse(JSON.parse(msg.content.toString()));
    } catch (err) {
      log.error(`[${name}] Invalid event: ${err}`);
      return null;
    }
  };

  const processMessage = async (
    channel: ConfirmChannel,
    msg: ConsumeMessage,
    event: Event | null,
  ): Promise<void> => {
    try {
      if (event) {
        // The queue has no DLX and a requeue would break event order, so retry in place.
        await withRetry(() => handle(event), { retries: 3, delay: 1000 });
      } else {
        channel.sendToQueue(dlq, msg.content, { persistent: true });
      }
    } catch (err) {
      log.error(`[${name}] Moving event to DLQ: ${err}`);
      channel.sendToQueue(dlq, msg.content, {
        persistent: true,
        headers: { "x-original-error": String(err) },
      });
    }
    channel.ack(msg);
  };

  const enqueueMessage = (
    channel: ConfirmChannel,
    msg: ConsumeMessage,
  ): void => {
    const event = parseEvent(msg);
    const key = event ? getOrderKey(event) : "invalid";
    const chain = (chains.get(key) ?? Promise.resolve())
      .then(() => processMessage(channel, msg, event))
      .catch((err) => {
        // The channel closed mid-flight; RabbitMQ redelivers the unacked event.
        log.warn(`[${name}] Could not settle event: ${err}`);
      })
      .finally(() => {
        if (chains.get(key) === chain) chains.delete(key);
      });
    chains.set(key, chain);
  };

  const consume = async (): Promise<void> => {
    const channel = await createConfirmChannel();
    channel.on("error", (err: Error) => {
      log.error(`[${name}] Channel error: ${err}`);
    });
    channel.on("close", scheduleRestart);

    await channel.assertQueue(queue, { durable: true });
    await channel.assertQueue(dlq, { durable: true });
    await channel.prefetch(PREFETCH);
    await channel.consume(queue, (msg) => {
      if (msg) enqueueMessage(channel, msg);
    });
    log.info(`[${name}] Consumer started...`);
  };

  const start = (): void => {
    consume().catch((err) => {
      log.error(`[${name}] Failed to start: ${err}`);
      scheduleRestart();
    });
  };

  const scheduleRestart = (): void => {
    setTimeout(start, RECONNECT_DELAY_MS);
  };

  return start;
}
