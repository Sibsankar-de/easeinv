import { cache } from "react";
import type { StoreConfigDTO } from "@/types";
import { MOCK_STORE_CONFIG } from "@/data/mock/mock-store";

/**
 * Server-side store configuration service.
 * Store details are hard coded in the store config and updated there, never fetched at runtime.
 */
export const getStoreConfig = cache(async (): Promise<StoreConfigDTO> => {
  return Promise.resolve(MOCK_STORE_CONFIG);
});
