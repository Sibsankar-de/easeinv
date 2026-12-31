import z from "zod";
import { JobErrorCode } from "../enums/job.enum";
import { webBuilderTasksSchema } from "./webBuilder.schema";

export const startJobSchema = z.object({
  retryCount: z.int().nonnegative(),
});

export const jobErrorSchema = z.object({
  code: z.enum(JobErrorCode),
  message: z.string(),
});

/** Payload of WEB_BUILDER_STORE_INIT and WEB_BUILDER_STORE_DEVELOP. */
export const webBuilderJobPayloadSchema = z.object({
  prompt: z.string(),
});

/** Result of WEB_BUILDER_STORE_DEVELOP. */
export const webBuilderJobResultSchema = z.object({
  message: z.string(),
  tasks: webBuilderTasksSchema,
  inputTokens: z.int().nonnegative(),
  outputTokens: z.int().nonnegative(),
  totalTokens: z.int().nonnegative(),
});

export type JobError = z.infer<typeof jobErrorSchema>;
