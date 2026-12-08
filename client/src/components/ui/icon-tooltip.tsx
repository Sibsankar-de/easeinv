"use client";

import React from "react";
import { Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type IconTooltipProps = {
  icon?: React.ReactNode;
  tooltip: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  /** @deprecated kept for API compatibility. */
  tooltipId?: string;
};

/** Inline help glyph with a shadcn Tooltip. */
export const IconTooltip = ({
  icon,
  tooltip,
  side = "bottom",
}: IconTooltipProps) => {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            aria-label={typeof tooltip === "string" ? tooltip : "More info"}
            className="inline-flex size-fit cursor-help items-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground [&_svg:not([class*='size-'])]:size-3.5"
          />
        }
      >
        {icon || <Info />}
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-sm">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
};
