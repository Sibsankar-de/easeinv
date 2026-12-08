"use client";

import Link from "next/link";
import { PanelLeft } from "lucide-react";
import { AppLogo, AppLogoFull } from "@/components/ui/app-logo";
import { Button } from "@/components/ui/button";
import { SidebarHeader, useSidebar } from "@/components/ui/sidebar";

/**
 * Sidebar header: brand logo + collapse toggle (design.md §4.1).
 * Expanded → full logo with a collapse button on the right.
 * Collapsed (icon rail) → app mark that turns into an expand button on hover.
 */
export function SidebarBrand({ href = "/profile" }: { href?: string }) {
  const { state, isMobile, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <SidebarHeader className="h-14 flex-row items-center justify-between border-b border-sidebar-border px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
      {collapsed ? (
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          tooltip="Expand sidebar"
          tooltipSide="right"
          aria-label="Expand sidebar"
          className="group/brand relative"
        >
          <AppLogo
            size={26}
            className="transition-opacity group-hover/brand:opacity-0"
          />
          <PanelLeft className="absolute text-muted-foreground opacity-0 transition-opacity group-hover/brand:opacity-100" />
        </Button>
      ) : (
        <>
          <Link
            href={href}
            aria-label="EaseInv home"
            className="inline-flex items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <AppLogoFull size={112} />
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleSidebar}
            tooltip={isMobile ? "Close menu" : "Collapse sidebar"}
            tooltipSide="right"
            aria-label={isMobile ? "Close menu" : "Collapse sidebar"}
            className="text-muted-foreground hover:text-foreground"
          >
            <PanelLeft />
          </Button>
        </>
      )}
    </SidebarHeader>
  );
}
