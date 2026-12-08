"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

export type BannerVariant =
  | "info"
  | "blue"
  | "primary"
  | "secondary"
  | "purple"
  | "warning"
  | "danger"
  | "success"
  | "neutral";

export type BannerSize = "sm" | "md";

export interface BannerProps {
  variant?: BannerVariant;
  size?: BannerSize;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  icon?:
    | React.ComponentType<{ className?: string }>
    | React.ReactElement
    | null;
  onClose?: () => void;
  className?: string;
}

/** Tone → token classes. Legacy colour names map onto semantic roles. */
const tones: Record<
  BannerVariant,
  { className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  info: { className: "border-info/20 bg-info/5 *:[svg]:text-info", icon: Info },
  blue: { className: "border-info/20 bg-info/5 *:[svg]:text-info", icon: Info },
  primary: {
    className: "border-primary/20 bg-primary/5 *:[svg]:text-primary",
    icon: Info,
  },
  secondary: {
    className: "border-primary/20 bg-primary/5 *:[svg]:text-primary",
    icon: Info,
  },
  purple: {
    className: "border-primary/20 bg-primary/5 *:[svg]:text-primary",
    icon: Info,
  },
  warning: {
    className: "border-warning/25 bg-warning/5 *:[svg]:text-warning",
    icon: AlertTriangle,
  },
  danger: {
    className: "border-destructive/20 bg-destructive/5 *:[svg]:text-destructive",
    icon: AlertCircle,
  },
  success: {
    className: "border-success/20 bg-success/5 *:[svg]:text-success",
    icon: CheckCircle2,
  },
  neutral: {
    className: "bg-muted/50 *:[svg]:text-muted-foreground",
    icon: Info,
  },
};

/** Persistent inline notice — shadcn `Alert` with semantic tones (design.md §5.3). */
export const Banner = ({
  variant = "info",
  size = "md",
  title,
  description,
  children,
  icon: customIcon,
  onClose,
  className,
}: BannerProps) => {
  const tone = tones[variant] ?? tones.info;
  const isSmall = size === "sm";

  let icon: React.ReactNode = null;
  if (customIcon === null) {
    icon = null;
  } else if (customIcon && React.isValidElement(customIcon)) {
    icon = customIcon;
  } else {
    const Icon = (customIcon ??
      tone.icon) as React.ComponentType<{ className?: string }>;
    icon = <Icon className={isSmall ? "size-4" : "size-4.5"} />;
  }

  const body = description || children;

  return (
    <Alert
      className={cn(
        "text-foreground",
        isSmall ? "px-3 py-2.5" : "gap-1 rounded-xl px-4 py-3.5",
        tone.className,
        className,
      )}
    >
      {icon}
      {title && <AlertTitle className="font-semibold">{title}</AlertTitle>}
      {body && (
        <AlertDescription
          className={cn(
            "leading-relaxed text-foreground/80",
            isSmall && "text-xs sm:text-sm",
            !title && "self-center",
          )}
        >
          {body}
        </AlertDescription>
      )}
      {onClose && (
        <AlertAction>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onClose}
            aria-label="Dismiss"
          >
            <X />
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
};
