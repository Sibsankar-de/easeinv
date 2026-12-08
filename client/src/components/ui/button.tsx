"use client"

import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { buttonVariants } from "@/components/ui/button-variants"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/*
 * shadcn/ui Button (base-nova) extended with EaseInv variants and behaviour
 * (design.md §5.2):
 *   variants: default | primary (alias) | outline | secondary | ghost | none/nav (alias)
 *             | destructive | danger (alias) | dark | link
 *   size:     md (app default, 36px, honours padding overrides) + all shadcn sizes
 *   props:    loading, loadingMessage, tooltip, tooltipSide
 */
type ButtonProps = Omit<ButtonPrimitive.Props, "type"> &
  VariantProps<typeof buttonVariants> & {
    type?: "button" | "submit" | "reset"
    /** Shows a spinner over the content and blocks interaction. */
    loading?: boolean
    loadingMessage?: string
    /** Text shown in a Tooltip on hover/focus. */
    tooltip?: React.ReactNode
    tooltipSide?: "top" | "bottom" | "left" | "right"
    /** @deprecated tooltips no longer need ids. */
    tooltipId?: string
  }

/** Props of the app Button (kept for existing imports). */
type ButtonType = ButtonProps
type ButtonVariant = NonNullable<ButtonProps["variant"]>

function Button({
  className,
  variant = "default",
  size = "md",
  type = "button",
  loading = false,
  loadingMessage,
  tooltip,
  tooltipSide = "bottom",
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tooltipId,
  children,
  ...props
}: ButtonProps) {
  const button = (
    <ButtonPrimitive
      data-slot="button"
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={cn(
        buttonVariants({ variant, size }),
        loading && "pointer-events-none",
        className
      )}
      {...props}
    >
      {children}
      {loading && (
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center gap-2 rounded-[inherit] bg-inherit"
        >
          <Spinner />
          {loadingMessage && <span className="text-sm">{loadingMessage}</span>}
        </span>
      )}
    </ButtonPrimitive>
  )

  if (!tooltip) return button

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent side={tooltipSide}>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

export { Button, buttonVariants }
export type { ButtonProps, ButtonType, ButtonVariant }
