import { StoreKeyEnvironment } from "@prisma/client";
import { z } from "zod";

export const storeKeyEnvironmentSchema = z.enum([
  StoreKeyEnvironment.DEVELOPMENT,
  StoreKeyEnvironment.PRODUCTION,
]);

export const createStoreKeySchema = z.object({
  environment: storeKeyEnvironmentSchema,
});

export const getStoreKeyQuerySchema = z.object({
  environment: storeKeyEnvironmentSchema,
});

export type CreateStoreKeyDTO = z.infer<typeof createStoreKeySchema>;
export type GetStoreKeyQueryDTO = z.infer<typeof getStoreKeyQuerySchema>;
