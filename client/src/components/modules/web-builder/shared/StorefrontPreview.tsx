"use client";

import { CSSProperties } from "react";
import { CircleUser, Search, ShoppingCart } from "lucide-react";
import { useSelector } from "react-redux";
import { selectCurrentStoreState } from "@/store/features/currentStoreSlice";
import { cn } from "@/utils/cn";

export type StorefrontColors = {
  background: string;
  surface: string;
  accent: string;
  text: string;
};

const DEFAULT_COLORS: StorefrontColors = {
  background: "var(--card)",
  surface: "var(--accent)",
  accent: "var(--primary)",
  text: "var(--foreground)",
};

const MAX_NAV_PAGES = 3;
const PRODUCTS = [0, 1, 2];

/** Decorative sketch of a storefront, titled with the name of the current store. */
export function StorefrontPreview({
  colors = DEFAULT_COLORS,
  pages = [],
  className,
}: {
  colors?: StorefrontColors;
  /** Shown in the menu, next to search, profile and cart. */
  pages?: string[];
  className?: string;
}) {
  const { data } = useSelector(selectCurrentStoreState);
  const style = {
    "--shop-background": colors.background,
    "--shop-surface": colors.surface,
    "--shop-accent": colors.accent,
    "--shop-text": colors.text,
  } as CSSProperties;

  return (
    <div
      aria-hidden
      style={style}
      className={cn(
        "w-full overflow-hidden rounded-xl border bg-(--shop-background) text-(--shop-text) shadow-md transition-colors duration-500 **:transition-colors **:duration-500",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 border-b bg-muted px-3 py-2.5">
        {[0, 1, 2].map((dot) => (
          <span key={dot} className="size-2 rounded-full bg-foreground/15" />
        ))}
        <span className="ml-2 h-4 flex-1 rounded-full bg-background" />
      </div>
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <span className="truncate text-sm font-semibold">
          {data.currentStore.name || "Your store"}
        </span>
        <span className="flex shrink-0 items-center gap-2.5 text-[0.625rem] opacity-70">
          {pages.slice(0, MAX_NAV_PAGES).map((page) => (
            <span
              key={page}
              className="animate-in duration-300 fade-in motion-reduce:animate-none"
            >
              {page}
            </span>
          ))}
          <Search className="size-3.5" />
          <CircleUser className="size-3.5" />
          <ShoppingCart className="size-3.5" />
        </span>
      </div>
      <div className="mx-4 space-y-2.5 rounded-lg bg-(--shop-surface) px-5 py-7">
        <span className="block h-2.5 w-3/5 rounded-full bg-(--shop-text) opacity-70" />
        <span className="block h-2 w-2/5 rounded-full bg-(--shop-text) opacity-30" />
        <span className="mt-4 block h-6 w-20 rounded-md bg-(--shop-accent)" />
      </div>
      <div className="grid grid-cols-3 gap-3 p-4">
        {PRODUCTS.map((product) => (
          <div key={product} className="space-y-2">
            <span className="block aspect-square rounded-lg bg-(--shop-surface)" />
            <span className="block h-1.5 w-4/5 rounded-full bg-(--shop-text) opacity-30" />
            <span className="block h-1.5 w-2/5 rounded-full bg-(--shop-accent) opacity-60" />
          </div>
        ))}
      </div>
    </div>
  );
}
