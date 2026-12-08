import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, LifeBuoy, Rocket, Terminal } from "lucide-react";
import { docsNav } from "@/constants/docs-nav";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/utils/cn";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Guides and API reference for EaseInv — billing, inventory, customers, coupons, shipping and integrations.",
};

const quickLinks = [
  {
    title: "Quick start",
    description: "Create a store and issue your first invoice.",
    href: "/docs/quick-start",
    icon: Rocket,
  },
  {
    title: "API explorer",
    description: "Send real API requests from your browser.",
    href: "/docs/api",
    icon: Terminal,
  },
  {
    title: "Help & support",
    description: "Can't find an answer? Talk to our team.",
    href: "/contact",
    icon: LifeBuoy,
  },
];

export default function DocsHomePage() {
  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border bg-card px-6 py-10 md:px-10 md:py-14">
        <div className="absolute -top-24 -right-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <BookOpen className="size-3.5" />
            EaseInv documentation
          </span>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Everything you need to run your store
          </h1>
          <p className="text-base leading-7 text-muted-foreground">
            Step-by-step guides for billing, inventory, customers, coupons and shipping —
            plus a complete API reference to connect EaseInv with your own tools.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/docs/quick-start" className={buttonVariants({ size: "md" })}>
              Get started
              <ArrowRight />
            </Link>
            <Link
              href="/docs/api-reference"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              API reference
            </Link>
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section className="grid gap-4 md:grid-cols-3">
        {quickLinks.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-start gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-accent/40"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <item.icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1 font-medium">
                {item.title}
                <ArrowRight className="size-3.5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {item.description}
              </span>
            </span>
          </Link>
        ))}
      </section>

      {/* All guides */}
      {docsNav.map((group) => (
        <section key={group.title} className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">{group.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.pages.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                className={cn(
                  "group flex gap-3 rounded-xl border bg-card p-4 transition-colors",
                  "hover:border-primary/40 hover:bg-accent/40",
                )}
              >
                <page.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{page.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {page.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
