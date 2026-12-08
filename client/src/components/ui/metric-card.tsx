import { PrimaryBox } from "@/components/ui/primary-box";
import { ElementType, ReactNode } from "react";
import { cn } from "@/utils/cn";

export type MetricTone = "primary" | "success" | "info" | "warning" | "danger";

const metricToneClass: Record<MetricTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  info: "bg-info/10 text-info",
  warning: "bg-warning/10 text-warning",
  danger: "bg-destructive/10 text-destructive",
};

export const MetricGrid = ({
  children,
  columns = 4,
  className,
}: {
  children: ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}) => (
  <div
    className={cn(
      "grid grid-cols-1 gap-4",
      columns === 2 && "md:grid-cols-2",
      columns === 3 && "md:grid-cols-3",
      columns === 4 && "md:grid-cols-2 xl:grid-cols-4",
      className,
    )}
  >
    {children}
  </div>
);

export const MetricCard = ({
  label,
  value,
  helper,
  icon: Icon,
  tone = "primary",
  className,
}: {
  label: string;
  value: string;
  helper: string;
  icon: ElementType;
  tone?: MetricTone;
  className?: string;
}) => (
  <PrimaryBox
    className={cn(
      "p-5",
      className,
    )}
  >
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {value}
        </p>
      </div>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          metricToneClass[tone],
        )}
      >
        <Icon className="size-4.5" />
      </span>
    </div>
    <p className="text-xs text-muted-foreground leading-relaxed">{helper}</p>
  </PrimaryBox>
);
