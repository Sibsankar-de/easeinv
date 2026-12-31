import { webBuilderTasksSchema } from "../schemas/webBuilder.schema";
import { parseJsonArray } from "../utils/jsonConverter";

export const webBuilderTasksConverter = (raw: unknown) =>
  parseJsonArray(webBuilderTasksSchema, raw);
