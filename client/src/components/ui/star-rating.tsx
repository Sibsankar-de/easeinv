"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/utils/cn";

const starSizes = {
  sm: "size-3.5",
  md: "size-4",
  lg: "size-6",
} as const;

type StarRatingSize = keyof typeof starSizes;

interface StarRatingProps {
  value: number;
  max?: number;
  size?: StarRatingSize;
  showValue?: boolean;
  className?: string;
  onChange?: (rating: number) => void;
  disabled?: boolean;
  ariaLabelPrefix?: string;
}

export const StarRating = ({
  value,
  max = 5,
  size = "md",
  showValue = false,
  className,
  onChange,
  disabled = false,
  ariaLabelPrefix = "Rate",
}: StarRatingProps) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const interactive = Boolean(onChange) && !disabled;
  const activeValue = hovered ?? value;
  const sizeClass = starSizes[size];

  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <div
        className="inline-flex items-center gap-0.5"
        role={interactive ? "radiogroup" : "img"}
        aria-label={
          interactive ? undefined : `${value.toFixed(1)} out of ${max} stars`
        }
        onMouseLeave={() => interactive && setHovered(null)}
      >
        {Array.from({ length: max }, (_, index) => {
          const starNumber = index + 1;
          const isFilled = interactive
            ? starNumber <= activeValue
            : starNumber <= Math.round(value);

          if (!interactive) {
            return (
              <Star
                key={starNumber}
                className={cn(
                  sizeClass,
                  isFilled
                    ? "fill-warning text-warning"
                    : "text-muted-foreground/30",
                )}
              />
            );
          }

          return (
            <button
              key={starNumber}
              type="button"
              role="radio"
              aria-checked={value === starNumber}
              aria-label={`${ariaLabelPrefix} ${starNumber} out of ${max} stars`}
              disabled={disabled}
              className="rounded-sm p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onMouseEnter={() => setHovered(starNumber)}
              onClick={() => onChange?.(starNumber)}
            >
              <Star
                className={cn(
                  sizeClass,
                  "transition-colors",
                  isFilled
                    ? "fill-warning text-warning"
                    : "text-muted-foreground/35 hover:text-warning/60",
                )}
              />
            </button>
          );
        })}
      </div>
      {showValue && (
        <span className="ml-1 text-xs font-medium text-muted-foreground tabular-nums">
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
};
