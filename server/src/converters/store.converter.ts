import { parseJson } from "../utils/jsonConverter";
import { onlineStoreContactSchema } from "../schemas/store.schema";

export const onlineStoreContactConverter = (raw: unknown) =>
  parseJson(onlineStoreContactSchema, raw);
