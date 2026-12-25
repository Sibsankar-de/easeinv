import amqp, { Channel } from "amqplib";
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

          // Assert main/retry/dlq triplet for a given base queue name
          const assertQueueTriplet = async (base: string) => {
            const dlq = `${base}_dlq`;
            const retry = `${base}_retry`;

            // 1. Assert DLQ
            await channel!.assertQueue(dlq, { durable: true });

            // 2. Assert Retry Queue (5s TTL -> routes back to Main on expiry)
            await channel!.assertQueue(retry, {
              durable: true,
              deadLetterExchange: "",
              deadLetterRoutingKey: base,
              messageTtl: 5000,
            });

            // 3. Assert Main Queue (DLX routes to Retry on nack)
            await channel!.assertQueue(base, {
              durable: true,
              deadLetterExchange: "",
              deadLetterRoutingKey: retry,
            });
          };

          // Email queue
          await assertQueueTriplet(`${env.RABBITMQ_EMAIL_QUEUE}_v2`);

          // Notification queue
          await assertQueueTriplet(`${env.RABBITMQ_NOTIFICATION_QUEUE}_v1`);

          // Elasticsearch indexing queue
          await assertQueueTriplet("elasticsearch_queue_v1");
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
