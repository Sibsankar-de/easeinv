"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { childPagesOf } from "@/constants/docs-nav";

/** Cards linking to the current page's in-depth sub-pages (used in overview MDX). */
export function SubPageCards() {
  const pathname = usePathname();
  const pages = childPagesOf(pathname);
  if (pages.length === 0) return null;

  return (
    <div className="my-8 grid gap-3 sm:grid-cols-2">
      {pages.map((page) => (
        <Link
          key={page.href}
          href={page.href}
          className="group flex gap-3 rounded-xl border bg-card p-4 no-underline transition-colors hover:border-primary/40 hover:bg-accent/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <page.icon className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1 font-medium text-foreground">
              {page.title}
              <ArrowRight className="size-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              {page.description}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
