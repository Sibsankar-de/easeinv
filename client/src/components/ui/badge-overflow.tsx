"use client"

import { Badge, type BadgeVariant } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "cn"

/**
 * Shows the first `max` items as badges and collapses the rest into a `+N`
 * badge; hovering (or focusing) it lists every item in a tooltip.
 */
function BadgeOverflow({
  items,
  max = 2,
  variant = "secondary",
  label = "items",
  className,
}: {
  items: string[]
  max?: number
  variant?: BadgeVariant
  /** Used in the tooltip heading and accessible label, e.g. "scopes". */
  label?: string
  className?: string
}) {
  const visible = items.slice(0, max)
  const hidden = items.length - visible.length

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {visible.map((item) => (
        <Badge key={item} variant={variant} className="font-mono text-[11px]">
          {item}
        </Badge>
      ))}
      {hidden > 0 && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Badge
                tabIndex={0}
                variant="outline"
                aria-label={`Show all ${items.length} ${label}`}
                className="cursor-default tabular-nums"
              />
            }
          >
            +{hidden}
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs flex-col items-start gap-1.5 py-2">
            <span className="text-[11px] font-medium opacity-70">
              All {label} ({items.length})
            </span>
            <span className="flex flex-wrap gap-1">
              {items.map((item) => (
                <span
                  key={item}
                  className="rounded bg-background/15 px-1.5 py-0.5 font-mono text-[11px]"
                >
                  {item}
                </span>
              ))}
            </span>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

export { BadgeOverflow }
