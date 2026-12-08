import React from "react";
import { cn } from "@/utils/cn";
import { StoreBreadcrumb } from "@/components/modules/navbar/StoreBreadcrumb";

/** Standalone (non-store) pages: profile, settings, invites. */
export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8", className)}>
      {children}
    </div>
  );
}

/**
 * Pages inside the store shell (design.md §4.2).
 * Renders the route breadcrumb (Dashboard › Sales) above the page content.
 */
export function StorePageContainer({
  children,
  className,
  showBreadcrumb = true,
}: {
  children: React.ReactNode;
  className?: string;
  showBreadcrumb?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[96rem] px-4 pt-4 pb-10 md:px-6",
        className,
      )}
    >
      {showBreadcrumb && <StoreBreadcrumb className="mb-4" />}
      {children}
    </div>
  );
}
