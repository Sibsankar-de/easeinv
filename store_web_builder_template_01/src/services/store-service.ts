import { cache } from "react";
import type { StoreConfigDTO } from "@/types";
import { MOCK_STORE_CONFIG } from "@/data/mock/mock-store";

/**
 * Server-side store configuration service.
 * Easeinv does not currently expose an external store config endpoint under /api/v1/*,
 * so storefront branding/metadata is loaded from store configuration placeholders.
 */
export const getStoreConfig = cache(async (): Promise<StoreConfigDTO> => {
  return Promise.resolve(MOCK_STORE_CONFIG);
});
