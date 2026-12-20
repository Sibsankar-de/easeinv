import Redis from "ioredis";
import { env } from "../configs/env";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!redisClient) {
    const commonOptions = {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
      retryStrategy(times: number) {
        if (times > 10) {
          log.error("Redis retry limit reached, stopping retries");
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    };

    redisClient = env.REDIS_URL
      ? new Redis(env.REDIS_URL, commonOptions)
      : new Redis({
          host: env.REDIS_HOST,
          port: env.REDIS_PORT,
          password: env.REDIS_PASSWORD,
          ...commonOptions,
        });

    redisClient.on("connect", () => {
      log.info("Connected to Redis");
    });

    redisClient.on("error", (err) => {
      log.error(`Redis client error: ${err.message}`);
    });
  }

  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();

  if (client.status === "wait") {
    await client.connect();
  }

  const pong = await client.ping();
  log.info(`Redis health check: ${pong}`);
}
