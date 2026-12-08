import * as React from "react"
import { cn } from "cn"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { IconTooltip } from "@/components/ui/icon-tooltip"
import { Separator } from "@/components/ui/separator"
import { ToggleButton } from "@/components/ui/toggle-button"

/*
 * Resource form layout (design.md §4.4) — product, coupon, shipping profile…
 *
 *   <FormLayout aside={<>…status, organisation, summary…</>}>
 *     <FormSection title="Details">…</FormSection>
 *     <FormActions>…</FormActions>
 *   </FormLayout>
 *
 * Main column holds the editable sections; the aside (≥ lg) is a sticky column
 * for status, organisation and a live summary. On small screens the aside stacks
 * below the main column.
 */

function FormLayout({
  children,
  aside,
  className,
}: {
  children: React.ReactNode
  aside?: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="form-layout"
      className={cn(
        "grid items-start gap-6",
        aside && "lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]",
        className
      )}
    >
      <div data-slot="form-layout-main" className="min-w-0 space-y-6">
        {children}
      </div>
      {aside && (
        <aside
          data-slot="form-layout-aside"
          className="min-w-0 space-y-6 lg:sticky lg:top-4"
        >
          {aside}
        </aside>
      )}
    </div>
  )
}

/** A titled card section of a form (shadcn Card composition). */
function FormSection({
  title,
  description,
  info,
  action,
  children,
  className,
  contentClassName,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Help text shown in an info tooltip next to the title. */
  info?: string
  /** Right-aligned header slot (badge, button…). */
  action?: React.ReactNode
  children?: React.ReactNode
  className?: string
  contentClassName?: string
}) {
  return (
    <Card data-slot="form-section" className={cn("gap-4 py-5", className)}>
      <CardHeader className="px-5">
        <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
          {title}
          {info && <IconTooltip tooltip={info} />}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {children && (
        <CardContent className={cn("space-y-4 px-5", contentClassName)}>
          {children}
        </CardContent>
      )}
    </Card>
  )
}

/** Label + control + optional hint, vertically stacked (shadcn Field). */
function FormField({
  label,
  htmlFor,
  required,
  info,
  hint,
  children,
  className,
}: {
  label: React.ReactNode
  htmlFor?: string
  required?: boolean
  info?: string
  hint?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Field className={cn("gap-2", className)}>
      <FieldLabel htmlFor={htmlFor} className="gap-1">
        {label}
        {required && (
          <span className="text-destructive" aria-hidden>
            *
          </span>
        )}
        {info && <IconTooltip tooltip={info} />}
      </FieldLabel>
      {children}
      {hint && <FieldDescription className="text-xs">{hint}</FieldDescription>}
    </Field>
  )
}

/** Switch row: title + description on the left, switch on the right. */
function FormSwitch({
  id,
  title,
  description,
  info,
  checked,
  onCheckedChange,
  disabled,
  className,
}: {
  id: string
  title: React.ReactNode
  description?: React.ReactNode
  info?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <Field
      orientation="horizontal"
      className={cn("items-start justify-between gap-6", className)}
    >
      <FieldContent>
        <FieldTitle className="flex items-center gap-1.5">
          <label htmlFor={id}>{title}</label>
          {info && <IconTooltip tooltip={info} />}
        </FieldTitle>
        {description && (
          <FieldDescription className="text-xs">{description}</FieldDescription>
        )}
      </FieldContent>
      <ToggleButton
        id={id}
        isActive={checked}
        onChange={onCheckedChange}
        disabled={disabled}
      />
    </Field>
  )
}

/** Key/value line for aside summaries. */
function SummaryRow({
  label,
  value,
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="summary-row"
      className={cn("flex items-start justify-between gap-4 text-sm", className)}
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </div>
  )
}

/** Bottom action row of a form: secondary actions left of the primary one. */
function FormActions({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <>
      <Separator />
      <div
        data-slot="form-actions"
        className={cn("flex flex-wrap items-center justify-end gap-2", className)}
      >
        {children}
      </div>
    </>
  )
}

export { FormLayout, FormSection, FormField, FormSwitch, SummaryRow, FormActions }
