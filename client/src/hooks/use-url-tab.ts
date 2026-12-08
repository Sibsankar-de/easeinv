"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Keeps a tab selection in the URL (`?tab=…`) so it can be linked to
 * (e.g. from the sidebar sub-navigation) and survives reloads.
 *
 *   const [tab, setTab] = useUrlTab(["products", "categories"], "products");
 */
export function useUrlTab<T extends string>(
  allowed: readonly T[],
  fallback: T,
  param = "tab",
): [T, (next: T) => void] {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const raw = searchParams.get(param) as T | null;
  const tab = raw && allowed.includes(raw) ? raw : fallback;

  const setTab = useCallback(
    (next: T) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === fallback) params.delete(param);
      else params.set(param, next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router, fallback, param],
  );

  return [tab, setTab];
}
