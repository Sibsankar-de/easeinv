"use client"

import * as React from "react"
import { cn } from "cn"

/*
 * shadcn/ui Label extended with a `required` marker.
 * Form labels stack above their control (`mb-2`); FieldLabel resets the margin.
 */
function Label({
  className,
  required = false,
  children,
  ...props
}: React.ComponentProps<"label"> & { required?: boolean }) {
  return (
    <label
      data-slot="label"
      className={cn(
        "mb-2 flex w-fit items-center gap-1 text-sm leading-none font-medium text-foreground select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      {required && (
        <span className="text-destructive" aria-hidden>
          *
        </span>
      )}
    </label>
  )
}

export { Label }
