"use client";

import Link from "next/link";
import { PanelLeft } from "lucide-react";
import { AppLogo, AppLogoFull } from "@/components/ui/app-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SidebarHeader, useSidebar } from "@/components/ui/sidebar";

export function SidebarBrand({
  href = "/profile",
  badge,
}: {
  href?: string;
  badge?: string;
}) {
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
            aria-label={badge ? `EaseInv ${badge}` : "EaseInv home"}
            className="inline-flex items-center gap-1.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <AppLogoFull size={112} />
            {badge && (
              <Badge
                variant="primary"
                className="h-4 px-1.5 text-[10px] font-semibold"
              >
                {badge}
              </Badge>
            )}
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
