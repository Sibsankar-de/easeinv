import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../configs/env";
import { createModuleLogger } from "../utils/logger";
import { withRetry } from "../utils/retry";

const log = createModuleLogger(import.meta.url);

let s3Client: S3Client | null = null;

export function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }

  return s3Client;
}

export function getS3PublicBaseUrl(): string {
  const configured = env.S3_PUBLIC_URL.trim().replace(/\/+$/, "");
  if (configured) return configured;

  const endpoint = env.S3_ENDPOINT.replace(/\/+$/, "");
  return `${endpoint}/${env.S3_BUCKET}`;
}

function getS3ErrorInfo(error: unknown): { name?: string; status?: number } {
  const err = error as {
    name?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return { name: err?.name, status: err?.$metadata?.httpStatusCode };
}

async function ensureBucket(): Promise<void> {
  const client = getS3Client();

  try {
    await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    log.info(`Connected to S3 bucket: ${env.S3_BUCKET}`);
  } catch (error: unknown) {
    const { name, status } = getS3ErrorInfo(error);
    const isMissingBucket =
      status === 404 || name === "NotFound" || name === "NoSuchBucket";

    if (!isMissingBucket) {
      throw error;
    }

    await client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
    log.info(`Created S3 bucket: ${env.S3_BUCKET}`);
  }
}

export async function connectS3(retries = 10, delay = 2000): Promise<void> {
  await withRetry(ensureBucket, {
    retries,
    delay,
    onAttempt: (attempt, total) => {
      log.info(
        `Connecting to S3 at ${env.S3_ENDPOINT} (attempt ${attempt}/${total})...`,
      );
    },
    onError: (error, attempt, total) => {
      const { name, status } = getS3ErrorInfo(error);
      const detail = status
        ? `HTTP ${status} (${name || "Error"})`
        : `${error}`;
      log.error(
        `Failed to connect to S3 (attempt ${attempt}/${total}): ${detail}`,
      );
    },
  });
}
