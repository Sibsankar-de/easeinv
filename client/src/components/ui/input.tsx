"use client"

import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { Eye, EyeOff, OctagonAlert } from "lucide-react"
import { cn } from "cn"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

/*
 * shadcn/ui Input extended with EaseInv field features (design.md §5.2).
 *
 *   <Input />                                   → plain shadcn input
 *   <Input icon={<Mail />} />                   → InputGroup with a leading addon
 *   <Input type="password" />                   → show/hide toggle
 *   <Input errorMessage="Required" />           → invalid state + message below
 *   <Input onValueChange={(value) => …} />      → string callback (native onChange still works)
 *
 * When any field feature is used, `className` targets the outer field wrapper and
 * `inputClass` targets the <input>.
 */

const inputBaseClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40"

type InputProps = React.ComponentProps<"input"> & {
  /** Receives the input's string value. */
  onValueChange?: (value: string) => void
  isInvalid?: boolean
  /** Leading icon rendered as an InputGroup addon. */
  icon?: React.ReactElement
  /** Trailing content (unit, kbd hint, button…) rendered as an InputGroup addon. */
  suffix?: React.ReactNode
  errorMessage?: string
  /** Classes for the inner <input> when field features are used. */
  inputClass?: string
}

/** @deprecated alias kept for existing imports — use `InputProps`. */
type InputType = InputProps

/**
 * The plain shadcn input. Used inside InputGroup (`InputGroupInput`) — it must never
 * render the field wrapper, or a password/invalid input would recurse forever.
 */
function InputBase({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(inputBaseClass, className)}
      {...props}
    />
  )
}

function Input({
  className,
  type,
  onChange,
  onValueChange,
  isInvalid = false,
  icon,
  suffix,
  errorMessage,
  inputClass,
  ...props
}: InputProps) {
  const [showPassword, setShowPassword] = React.useState(false)
  const isPassword = type === "password"
  const hasError = isInvalid || !!errorMessage
  const isField = !!(icon || suffix || errorMessage || isPassword || isInvalid)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(e)
    onValueChange?.(e.target.value)
  }

  if (!isField) {
    return (
      <InputPrimitive
        type={type}
        data-slot="input"
        className={cn(inputBaseClass, className)}
        onChange={handleChange}
        onWheel={type === "number" ? (e) => e.currentTarget.blur() : undefined}
        {...props}
      />
    )
  }

  const errorId = errorMessage && props.id ? `${props.id}-error` : undefined

  return (
    <div className={cn("relative w-full", errorMessage && "mb-6", className)}>
      <InputGroup className="bg-card dark:bg-input/30">
        <InputGroupInput
          aria-invalid={hasError || undefined}
          aria-describedby={errorId}
          className={cn("h-full", inputClass)}
          onChange={handleChange}
          onWheel={(e) => e.currentTarget.blur()}
          type={isPassword && showPassword ? "text" : (type ?? "text")}
          {...props}
        />
        {icon && (
          <InputGroupAddon className="[&>svg]:size-4">{icon}</InputGroupAddon>
        )}
        {(isPassword || hasError || suffix) && (
          <InputGroupAddon align="inline-end">
            {suffix}
            {hasError && (
              <OctagonAlert className="size-4 text-destructive" aria-hidden />
            )}
            {isPassword && (
              <InputGroupButton
                size="icon-xs"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((p) => !p)}
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </InputGroupButton>
            )}
          </InputGroupAddon>
        )}
      </InputGroup>
      {errorMessage && (
        <p
          id={errorId}
          role="alert"
          className="absolute top-full left-0 mt-1 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      )}
    </div>
  )
}

export { Input, InputBase }
export type { InputProps, InputType }
