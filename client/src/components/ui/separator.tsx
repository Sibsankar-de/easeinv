"use client"

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"
import { cn } from "cn"

/*
 * shadcn/ui Separator extended with an optional centred label
 * (e.g. "Or continue with").
 */
function Separator({
  className,
  orientation = "horizontal",
  text,
  ...props
}: SeparatorPrimitive.Props & { text?: string }) {
  if (text && orientation === "horizontal") {
    return (
      <div
        data-slot="separator-with-text"
        className={cn("flex w-full items-center gap-3", className)}
      >
        <SeparatorPrimitive
          data-slot="separator"
          orientation="horizontal"
          className="h-px flex-1 bg-border"
        />
        <span className="shrink-0 text-xs font-medium text-muted-foreground">
          {text}
        </span>
        <SeparatorPrimitive
          data-slot="separator"
          orientation="horizontal"
          className="h-px flex-1 bg-border"
        />
      </div>
    )
  }

  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
