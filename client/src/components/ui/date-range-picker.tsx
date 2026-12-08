"use client";

import React, { useState } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarDays, Check, ChevronDown, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AnalyticsFilterState, AnalyticsPeriod } from "@/types/AnalyticsTypes";
import { formatDateDisplay, parseDateStr, toDateStr } from "@/utils/date-utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/utils/cn";

interface PresetOption {
  label: string;
  key: string;
  getRange: () => { start: string; end: string };
}

const PRESETS: PresetOption[] = [
  {
    label: "Today",
    key: "today",
    getRange: () => {
      const t = toDateStr(new Date());
      return { start: t, end: t };
    },
  },
  {
    label: "Yesterday",
    key: "yesterday",
    getRange: () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      const t = toDateStr(d);
      return { start: t, end: t };
    },
  },
  {
    label: "Last 7 days",
    key: "7days",
    getRange: () => {
      const start = new Date();
      start.setDate(start.getDate() - 6);
      return { start: toDateStr(start), end: toDateStr(new Date()) };
    },
  },
  {
    label: "Last 30 days",
    key: "30days",
    getRange: () => {
      const start = new Date();
      start.setDate(start.getDate() - 29);
      return { start: toDateStr(start), end: toDateStr(new Date()) };
    },
  },
  {
    label: "This month",
    key: "thisMonth",
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: toDateStr(start), end: toDateStr(now) };
    },
  },
  {
    label: "Last month",
    key: "lastMonth",
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { start: toDateStr(start), end: toDateStr(end) };
    },
  },
];

const PERIOD_OPTIONS: { label: string; value: AnalyticsPeriod }[] = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
];

interface DateRangePickerProps {
  value: AnalyticsFilterState;
  onChange: (value: AnalyticsFilterState) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Analytics period / custom range picker.
 * shadcn composition: Popover + ToggleGroup (period) + preset list + Calendar (range).
 */
export const DateRangePicker = ({
  value,
  onChange,
  className,
  disabled,
}: DateRangePickerProps) => {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const [month, setMonth] = useState<Date | undefined>();

  const handleOpenChange = (next: boolean) => {
    if (next) {
      const from = parseDateStr(value.startDate);
      const to = parseDateStr(value.endDate);
      setDraft(from ? { from, to } : undefined);
      setMonth(from ?? new Date());
    }
    setOpen(next);
  };

  const draftStart = draft?.from ? toDateStr(draft.from) : undefined;
  const draftEnd = draft?.to ? toDateStr(draft.to) : undefined;
  const activePresetKey = PRESETS.find((p) => {
    const r = p.getRange();
    return r.start === draftStart && r.end === draftEnd;
  })?.key;

  const applyPreset = (preset: PresetOption) => {
    const r = preset.getRange();
    const from = parseDateStr(r.start)!;
    setDraft({ from, to: parseDateStr(r.end) });
    setMonth(from);
  };

  const applyCustomRange = () => {
    if (!draftStart || !draftEnd) return;
    onChange({
      mode: "custom",
      period: value.period,
      startDate: draftStart,
      endDate: draftEnd,
    });
    setOpen(false);
  };

  const clearCustomRange = () => {
    onChange({ mode: "period", period: value.period });
    setOpen(false);
  };

  const setPeriod = (period: AnalyticsPeriod) => {
    onChange({ mode: "period", period });
    setOpen(false);
  };

  const isCustom = value.mode === "custom" && value.startDate && value.endDate;
  const triggerLabel = isCustom
    ? `${formatDateDisplay(value.startDate)} – ${formatDateDisplay(value.endDate)}`
    : `${PERIOD_OPTIONS.find((o) => o.value === value.period)?.label ?? "Select"} period`;

  return (
    <div className={cn("relative w-full sm:w-auto", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          disabled={disabled}
          render={
            <Button
              variant="outline"
              className={cn(
                "group/field h-9 w-full justify-start gap-2 bg-card px-3 font-normal sm:min-w-56",
                isCustom && "pr-9",
              )}
            />
          }
        >
          <CalendarDays className="text-muted-foreground transition-colors group-focus-visible/field:text-primary group-aria-expanded/field:text-primary group-data-popup-open/field:text-primary" />
          <span className="flex-1 truncate text-left">{triggerLabel}</span>
          {!isCustom && <ChevronDown className="text-muted-foreground" />}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-auto max-w-[calc(100vw-1.5rem)] gap-0 overflow-auto p-0"
        >
          {/* Period quick switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3">
            <span className="text-xs font-medium text-muted-foreground uppercase">
              Group by
            </span>
            <ToggleGroup
              variant="outline"
              size="sm"
              value={value.mode === "period" ? [value.period] : []}
              onValueChange={(vals) => {
                const next = vals[vals.length - 1] as AnalyticsPeriod | undefined;
                if (next) setPeriod(next);
              }}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <ToggleGroupItem key={opt.value} value={opt.value} className="px-3">
                  {opt.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <Separator />

          <div className="flex flex-col sm:flex-row">
            {/* Presets */}
            <div className="flex gap-1 overflow-x-auto p-2 sm:w-40 sm:flex-col sm:border-r">
              {PRESETS.map((preset) => {
                const active = activePresetKey === preset.key;
                return (
                  <Button
                    key={preset.key}
                    variant="ghost"
                    size="sm"
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      "shrink-0 justify-between font-normal sm:w-full",
                      active && "bg-accent text-accent-foreground",
                    )}
                  >
                    {preset.label}
                    {active && <Check className="hidden sm:block" />}
                  </Button>
                );
              })}
            </div>

            {/* Range calendar */}
            <Calendar
              mode="range"
              numberOfMonths={isMobile ? 1 : 2}
              month={month}
              onMonthChange={setMonth}
              selected={draft}
              onSelect={setDraft}
              disabled={{ after: new Date() }}
              className="p-3"
            />
          </div>

          <Separator />
          <div className="flex flex-col-reverse items-stretch justify-between gap-2 p-3 sm:flex-row sm:items-center">
            <p className="text-xs text-muted-foreground">
              {draftStart && draftEnd
                ? `${formatDateDisplay(draftStart)} – ${formatDateDisplay(draftEnd)}`
                : draftStart
                  ? "Select an end date"
                  : "Select a start date"}
            </p>
            <div className="flex gap-2">
              {value.mode === "custom" && (
                <Button variant="ghost" size="sm" onClick={clearCustomRange}>
                  Reset
                </Button>
              )}
              <Button
                size="sm"
                disabled={!draftStart || !draftEnd}
                onClick={applyCustomRange}
              >
                Apply range
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {isCustom && !disabled && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Clear custom range"
          className="absolute top-1.5 right-1.5 text-muted-foreground"
          onClick={clearCustomRange}
        >
          <X />
        </Button>
      )}
    </div>
  );
};
