import { randomUUID } from "crypto";
import path from "path";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../configs/env";
import { getS3Client, getS3PublicBaseUrl } from "../lib/s3";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

const buildObjectKey = (folder: string, filename: string): string => {
  const rawExt = path.extname(filename);
  const ext = rawExt.toLowerCase().replace(/[^a-z0-9.]/g, "");
  const baseName = path
    .basename(filename, rawExt)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  const uniqueName = baseName
    ? `${baseName}-${randomUUID()}${ext}`
    : `${randomUUID()}${ext}`;

  return `${folder.replace(/^\/+|\/+$/g, "")}/${uniqueName}`;
};

const getKeyFromUrl = (fileUrl: string): string | null => {
  const prefixes = [
    getS3PublicBaseUrl(),
    `${env.S3_ENDPOINT.replace(/\/+$/, "")}/${env.S3_BUCKET}`,
  ];

  for (const prefix of prefixes) {
    if (fileUrl.startsWith(`${prefix}/`)) {
      return fileUrl.slice(prefix.length + 1);
    }
  }

  return null;
};

export const uploadToS3 = async (
  buffer: Buffer,
  filename: string,
  folder: string,
  contentType?: string,
): Promise<{ url: string; key: string }> => {
  const key = buildObjectKey(folder, filename);
  const client = getS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType || "application/octet-stream",
    }),
  );

  return {
    url: `${getS3PublicBaseUrl()}/${key}`,
    key,
  };
};

export const deleteFromS3 = async (fileUrlOrKey: string): Promise<boolean> => {
  const key = /^https?:\/\//i.test(fileUrlOrKey)
    ? getKeyFromUrl(fileUrlOrKey)
    : fileUrlOrKey.replace(/^\/+/, "");

  if (!key) return false;

  try {
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      }),
    );
    return true;
  } catch (error) {
    log.error(`Failed deletion from S3 (${key}): ${error}`);
    return false;
  }
};
