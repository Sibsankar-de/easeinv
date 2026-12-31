import {
  jobErrorSchema,
  webBuilderJobPayloadSchema,
  webBuilderJobResultSchema,
} from "../schemas/job.schema";
import { parseJson } from "../utils/jsonConverter";

export const jobErrorConverter = (raw: unknown) =>
  parseJson(jobErrorSchema, raw);

export const webBuilderJobPayloadConverter = (raw: unknown) =>
  parseJson(webBuilderJobPayloadSchema, raw);

export const webBuilderJobResultConverter = (raw: unknown) =>
  parseJson(webBuilderJobResultSchema, raw);
