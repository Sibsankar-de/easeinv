import React from "react";
import { cn } from "@/utils/cn";

interface SpreadTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  children?: React.ReactNode;
  className?: string;
  as?: "span" | "h1" | "h2" | "h3" | "h4" | "p" | "label";
  tracking?: "wide" | "wider" | "widest";
}

export function SpreadText({
  children,
  className,
  as: Component = "span",
  tracking = "wider",
  ...props
}: SpreadTextProps) {
  const trackingClass = {
    wide: "tracking-wide",
    wider: "tracking-wider",
    widest: "tracking-widest",
  }[tracking];

  return (
    <Component
      className={cn(
        "text-xs font-semibold uppercase select-none",
        trackingClass,
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
