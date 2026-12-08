"use client";

import React, { useState } from "react";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatDateDisplay, parseDateStr, toDateStr } from "@/utils/date-utils";
import { cn } from "@/utils/cn";

export interface DateInputProps {
  value?: string; // YYYY-MM-DD
  onChange?: (value: string) => void;
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
  placeholder?: string;
  disabled?: boolean;
  isInvalid?: boolean;
  errorMessage?: string;
  icon?: React.ReactElement;
  className?: string;
  inputClass?: string;
  id?: string;
  name?: string;
  /** Show a clear (×) button when a value is set. Default true. */
  clearable?: boolean;
}

/**
 * Date picker field — shadcn date-picker composition (Popover + Calendar)
 * with month/year dropdowns in the caption.
 */
export const DateInput = ({
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a date",
  disabled,
  isInvalid,
  errorMessage,
  icon,
  className,
  inputClass,
  id,
  name,
  clearable = true,
}: DateInputProps) => {
  const [open, setOpen] = useState(false);
  const selected = parseDateStr(value);
  const minDate = parseDateStr(min);
  const maxDate = parseDateStr(max);
  const hasError = isInvalid || !!errorMessage;

  const disabledMatchers = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];

  return (
    <div className={cn("relative w-full", errorMessage && "mb-6", className)}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          disabled={disabled}
          render={
            <Button
              id={id}
              variant="outline"
              aria-invalid={hasError || undefined}
              className={cn(
                "group/field h-9 w-full justify-start gap-2 bg-card px-3 font-normal",
                !selected && "text-muted-foreground",
                inputClass,
              )}
            />
          }
        >
          <span className="text-muted-foreground transition-colors group-focus-visible/field:text-primary group-aria-expanded/field:text-primary group-data-popup-open/field:text-primary [&_svg]:size-4">
            {icon ?? <CalendarDays />}
          </span>
          <span className="flex-1 truncate text-left">
            {selected ? formatDateDisplay(value) : placeholder}
          </span>
          {!(clearable && selected && !disabled) && (
            <ChevronDown className="size-4 text-muted-foreground" />
          )}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            captionLayout="dropdown"
            selected={selected}
            defaultMonth={selected}
            startMonth={minDate ?? new Date(1990, 0)}
            endMonth={maxDate ?? new Date(new Date().getFullYear() + 20, 11)}
            disabled={disabledMatchers}
            onSelect={(date) => {
              if (!date) return;
              onChange?.(toDateStr(date));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && selected && !disabled && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Clear date"
          className="absolute top-1.5 right-1.5 text-muted-foreground"
          onClick={() => onChange?.("")}
        >
          <X />
        </Button>
      )}
      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full left-0 mt-1 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
};
