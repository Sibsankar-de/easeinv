import { cache } from "react";
import type { StoreConfigDTO } from "@/types";
import { MOCK_STORE_CONFIG } from "@/data/mock/mock-store";

const UNFILLED_FLAG = /^\[STORE_\w+\]$/;
const DEFAULT_STORE_NAME = "Online Store";

const getFilled = (value?: string): string | undefined =>
  value && !UNFILLED_FLAG.test(value) ? value : undefined;

/** Drops the `[STORE_*]` flags that are not filled in yet, so that visitors never see them. */
function removeUnfilledFlags(store: StoreConfigDTO): StoreConfigDTO {
  const name = getFilled(store.name) ?? DEFAULT_STORE_NAME;
  const { contact, socialLinks, seo } = store;

  return {
    ...store,
    name,
    tagline: getFilled(store.tagline),
    announcementText: getFilled(store.announcementText),
    heroTitle: getFilled(store.heroTitle),
    heroSubtitle: getFilled(store.heroSubtitle),
    manifestoQuote: getFilled(store.manifestoQuote),
    manifestoAuthor: getFilled(store.manifestoAuthor),
    logoUrl: getFilled(store.logoUrl),
    faviconUrl: getFilled(store.faviconUrl),
    contact: {
      email: getFilled(contact.email) ?? "",
      phone: getFilled(contact.phone),
      address: getFilled(contact.address),
      supportHours: getFilled(contact.supportHours),
    },
    socialLinks: Object.fromEntries(
      Object.entries(socialLinks).filter(([, url]) => getFilled(url))
    ),
    seo: {
      ...seo,
      metaTitle: getFilled(seo.metaTitle) ?? name,
      metaDescription: getFilled(seo.metaDescription) ?? `Shop online at ${name}.`,
      keywords: seo.keywords.filter(getFilled),
    },
  };
}

/**
 * Server-side store configuration service.
 * Store details are hard coded in the store config and updated there, never fetched at runtime.
 */
export const getStoreConfig = cache(
  async (): Promise<StoreConfigDTO> => removeUnfilledFlags(MOCK_STORE_CONFIG)
);
