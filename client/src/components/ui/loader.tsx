"use client";

import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/utils/cn";

/**
 * Spinner (shadcn `Spinner`). Use only for small inline areas or
 * full-page transitions — prefer `Skeleton` for content (design.md §5.3).
 */
export const Loader = ({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
  /** @deprecated kept for API compatibility. */
  stroke?: number;
}) => {
  return (
    <Spinner
      className={cn("text-primary", className)}
      style={{ width: size, height: size }}
    />
  );
};

/** Indeterminate top bar used inside popovers while results load. */
export function SliderLoader({
  isVisible,
  className,
}: {
  isVisible?: boolean;
  className?: string;
}) {
  if (!isVisible) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className={cn(
        "relative h-0.5 w-full overflow-hidden bg-primary/10",
        className,
      )}
    >
      <div className="absolute inset-y-0 left-0 w-1/3 animate-[slider-loader_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
    </div>
  );
}
