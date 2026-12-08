import * as React from "react"
import { cn } from "cn"

/*
 * shadcn/ui Textarea extended with `onValueChange` (string) and `isInvalid`.
 */
type TextareaProps = React.ComponentProps<"textarea"> & {
  onValueChange?: (value: string) => void
  isInvalid?: boolean
}

/** @deprecated alias kept for existing imports — use `TextareaProps`. */
type TextareaType = TextareaProps

function Textarea({
  className,
  onChange,
  onValueChange,
  isInvalid,
  ...props
}: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      aria-invalid={isInvalid || props["aria-invalid"] || undefined}
      onChange={(e) => {
        onChange?.(e)
        onValueChange?.(e.target.value)
      }}
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-card px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
export type { TextareaProps, TextareaType }
