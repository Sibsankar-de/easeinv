"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { HeaderNavbar } from "@/components/modules/navbar/Navbar";
import { DocsSidebar } from "@/components/modules/docs/DocsSidebar";
import { OnThisPage } from "@/components/modules/docs/OnThisPage";
import { DocsSearch } from "@/components/modules/docs/DocsSearch";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
  allDocPages,
  type DocSearchEntry,
} from "@/constants/docs-nav";
import { Footer } from "./Footer";
import { cn } from "@/utils/cn";

/**
 * Documentation shell (design.md §4.5):
 * sidebar · breadcrumb · article · "On this page" (≥ xl) · prev/next.
 */
export function DocPageLayout({
  children,
  searchIndex,
}: {
  children: React.ReactNode;
  searchIndex: DocSearchEntry[];
}) {
  const pathname = usePathname();
  const index = allDocPages.findIndex((p) => p.href === pathname);
  const page = index >= 0 ? allDocPages[index] : null;
  const prev = index > 0 ? allDocPages[index - 1] : null;
  const next = index >= 0 && index < allDocPages.length - 1 ? allDocPages[index + 1] : null;

  const isHome = pathname === "/docs";
  const isApiExplorer = pathname === "/docs/api";
  const showToc = !!page && !isApiExplorer;

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <DocsSidebar />
      <SidebarInset className="min-w-0 overflow-hidden">
        <HeaderNavbar
          showLogo={false}
          showSidebarTrigger
          search={<DocsSearch index={searchIndex} />}
        />

        <main
          id="docs-scroll"
          className="flex min-w-0 flex-1 flex-col justify-between overflow-y-auto scroll-smooth"
        >
          <div
            className={cn(
              "mx-auto w-full flex-1 px-5 pt-6 pb-12 md:px-10",
              isApiExplorer || isHome ? "max-w-[96rem]" : "max-w-6xl",
            )}
          >
            <div className={cn(showToc && "xl:grid xl:grid-cols-[minmax(0,1fr)_14rem] xl:gap-12")}>
              <article className="min-w-0">
                {page && (
                  <Breadcrumb className="mb-6">
                    <BreadcrumbList>
                      <BreadcrumbItem>
                        <BreadcrumbLink render={<Link href="/docs" />}>Docs</BreadcrumbLink>
                      </BreadcrumbItem>
                      <BreadcrumbSeparator />
                      <BreadcrumbItem>{page.group}</BreadcrumbItem>
                      <BreadcrumbSeparator />
                      {page.parent && (
                        <>
                          <BreadcrumbItem>
                            <BreadcrumbLink render={<Link href={page.parent.href} />}>
                              {page.parent.title}
                            </BreadcrumbLink>
                          </BreadcrumbItem>
                          <BreadcrumbSeparator />
                        </>
                      )}
                      <BreadcrumbItem>
                        <BreadcrumbPage className="font-medium">{page.title}</BreadcrumbPage>
                      </BreadcrumbItem>
                    </BreadcrumbList>
                  </Breadcrumb>
                )}

                <div data-doc-content>{children}</div>

                {page && (prev || next) && (
                  <nav
                    aria-label="Docs pagination"
                    className="mt-14 grid gap-3 border-t pt-8 sm:grid-cols-2"
                  >
                    {prev ? (
                      <Link
                        href={prev.href}
                        className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40"
                      >
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
                          Previous
                        </span>
                        <span className="mt-1 block font-medium">{prev.title}</span>
                      </Link>
                    ) : (
                      <span />
                    )}
                    {next && (
                      <Link
                        href={next.href}
                        className="group rounded-xl border bg-card p-4 text-right transition-colors hover:border-primary/40 hover:bg-accent/40"
                      >
                        <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                          Next
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                        <span className="mt-1 block font-medium">{next.title}</span>
                      </Link>
                    )}
                  </nav>
                )}
              </article>

              {showToc && (
                <aside className="hidden xl:block">
                  <div className="sticky top-6">
                    <OnThisPage />
                  </div>
                </aside>
              )}
            </div>
          </div>

          <Footer />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
