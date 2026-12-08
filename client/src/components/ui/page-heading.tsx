"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/utils/cn";

interface PageHeadingProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Right-aligned page actions (primary action last). */
  actions?: React.ReactNode;
  /** Renders a back button before the title. */
  backHref?: string;
  backLabel?: string;
  /** Small elements next to the title (status badge, etc.). */
  meta?: React.ReactNode;
  className?: string;
}

/**
 * The first element of every page (design.md §4.2).
 * Title · description · optional back link · actions.
 */
export function PageHeading({
  title,
  description,
  actions,
  backHref,
  backLabel = "Back",
  meta,
  className,
}: PageHeadingProps) {
  return (
    <header
      className={cn(
        "mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label={backLabel}
            className={cn(
              buttonVariants({ variant: "outline", size: "icon" }),
              "mt-0.5 size-9 shrink-0",
            )}
          >
            <ArrowLeft />
          </Link>
        )}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            {meta}
          </div>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
