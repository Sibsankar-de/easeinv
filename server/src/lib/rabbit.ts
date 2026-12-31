import amqp, { Channel, ConfirmChannel } from "amqplib";
import { env } from "../configs/env";
import { createModuleLogger } from "../utils/logger";
import { withRetry } from "../utils/retry";

const log = createModuleLogger(import.meta.url);

let connection: any = null;
let channel: Channel | null = null;
let channelPromise: Promise<Channel> | null = null;

async function connectWithRetry(retries = 10, delay = 2000): Promise<any> {
  const connectionUri = env.RABBITMQ_CONNECTION_URI;
  if (!connectionUri) {
    throw new Error(
      "RABBITMQ_CONNECTION_URI is not defined in environment variables",
    );
  }
  const maskedUri = connectionUri.match(/(?<=@)[^/]+/)?.[0];

  return withRetry(
    async () => {
      const conn = await amqp.connect(connectionUri);
      log.info("Successfully connected to RabbitMQ");
      return conn;
    },
    {
      retries,
      delay,
      onAttempt: (attempt, total) => {
        log.info(
          `Connecting to RabbitMQ at ${maskedUri} (attempt ${attempt}/${total})...`,
        );
      },
      onError: (err, attempt, total) => {
        log.error(
          `Failed to connect to RabbitMQ (attempt ${attempt}/${total}): ${err}`,
        );
      },
    },
  );
}

/** Asserts the main/retry/dlq triplet for a base queue name. */
export async function assertQueueTriplet(
  target: Channel,
  base: string,
): Promise<void> {
  const dlq = `${base}_dlq`;
  const retry = `${base}_retry`;

  await target.assertQueue(dlq, { durable: true });

  // 5s TTL, then DLX routes the message back to the main queue
  await target.assertQueue(retry, {
    durable: true,
    deadLetterExchange: "",
    deadLetterRoutingKey: base,
    messageTtl: 5000,
  });

  await target.assertQueue(base, {
    durable: true,
    deadLetterExchange: "",
    deadLetterRoutingKey: retry,
  });
}

export async function getChannel(): Promise<Channel> {
  if (channel) return channel;
  if (channelPromise) return channelPromise;

  channelPromise = (async () => {
    try {
      if (!connection) {
        connection = await connectWithRetry();

        connection.on("error", (err: Error) => {
          log.error("RabbitMQ connection error: " + err);
          connection = null;
          channel = null;
          channelPromise = null;
        });

        connection.on("close", () => {
          log.warn("RabbitMQ connection closed");
          connection = null;
          channel = null;
          channelPromise = null;
        });
      }

      if (!channel && connection) {
        channel = await connection.createChannel();

        if (channel) {
          channel.on("error", (err: Error) => {
            log.error("RabbitMQ channel error: " + err);
            channel = null;
            channelPromise = null;
          });

          channel.on("close", () => {
            log.warn("RabbitMQ channel closed");
            channel = null;
            channelPromise = null;
          });

          // Email queue
          await assertQueueTriplet(channel, `${env.RABBITMQ_EMAIL_QUEUE}_v2`);

          // Notification queue
          await assertQueueTriplet(channel, `${env.RABBITMQ_NOTIFICATION_QUEUE}_v1`);

          // Elasticsearch indexing queue
          await assertQueueTriplet(channel, `${env.RABBITMQ_ELASTICSEARCH_QUEUE}_v1`);
        }
      }

      if (!channel) {
        throw new Error("Failed to create RabbitMQ channel");
      }

      return channel;
    } catch (error) {
      log.error("Failed to initialize RabbitMQ channel: " + error);
      channelPromise = null;
      throw error;
    }
  })();

  return channelPromise;
}

/**
 * Opens a separate confirm channel on the shared connection, so a channel-level
 * failure cannot close the channel used by the other workers.
 */
export async function createConfirmChannel(): Promise<ConfirmChannel> {
  await getChannel();
  return connection.createConfirmChannel();
}

/** Publishes persistent JSON messages on its own confirm channel, reopened after it closes. */
export function createQueuePublisher(
  assertQueues: (channel: ConfirmChannel) => Promise<void>,
): (queue: string, payload: unknown) => Promise<void> {
  let publisherPromise: Promise<ConfirmChannel> | null = null;

  const openPublisherChannel = async (): Promise<ConfirmChannel> => {
    const publisher = await createConfirmChannel();
    publisher.on("error", (err: Error) => {
      log.error(`RabbitMQ publisher channel error: ${err}`);
    });
    publisher.on("close", () => {
      publisherPromise = null;
    });
    await assertQueues(publisher);
    return publisher;
  };

  return async (queue, payload) => {
    publisherPromise ??= openPublisherChannel().catch((err) => {
      publisherPromise = null;
      throw err;
    });
    const publisher = await publisherPromise;
    publisher.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), {
      persistent: true,
      contentType: "application/json",
    });
    await publisher.waitForConfirms();
  };
}
