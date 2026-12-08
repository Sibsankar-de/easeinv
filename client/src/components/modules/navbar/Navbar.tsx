"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LifeBuoy,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { AppLogo, AppLogoFull } from "@/components/ui/app-logo";
import { Button, ButtonType } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useNavContext } from "@/contexts/NavContext";
import { useAppRouter as useRouter } from "@/hooks/useAppRouter";
import {
  fetchNotificationsThunk,
  selectNotificationState,
} from "@/store/features/notificationSlice";
import { AppDispatch } from "@/store/store";
import { NotificationPane } from "../notifications/NotificationPane";
import { NavbarSearch } from "./NavbarSearch";
import { ProfileDropdown } from "./ProfileDropdown";
import { SettingsNavDropdown } from "./SettingsNavDropdown";
import { SideNavMenu } from "./SideNavMenu";
import { SidebarBrand } from "./SidebarBrand";
import { StoreSelector } from "./StoreSelector";

/* -------------------------------------------------------------------------- */
/* Notifications                                                              */
/* -------------------------------------------------------------------------- */

function NotificationBellButton() {
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated } = useAuth();
  const { unreadCount } = useSelector(selectNotificationState);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    // Initial fetch on mount / login (real-time WebSockets handle subsequent updates)
    dispatch(fetchNotificationsThunk({ page: 1 }));
  }, [isAuthenticated, dispatch]);

  if (!isAuthenticated) return null;

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen((prev) => !prev)}
        tooltip="Notifications"
        aria-label="Open notifications"
        className="relative text-muted-foreground hover:text-foreground"
      >
        <Bell />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground ring-2 ring-card tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>
      <NotificationPane isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Store app sidebar (shadcn Sidebar, collapsible to icons, Sheet on mobile)  */
/* -------------------------------------------------------------------------- */

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarBrand />

      <SidebarContent>
        <SideNavMenu />
      </SidebarContent>

      <SidebarFooter className="gap-0.5 border-t border-sidebar-border">
        <SettingsNavDropdown />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Help & Support"
              render={<Link href="/contact" />}
            >
              <LifeBuoy />
              <span>Help & Support</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Read docs"
              render={<Link href="/docs" target="_blank" rel="noopener" />}
            >
              <BookOpen />
              <span>Read docs</span>
              <ExternalLink className="ml-auto size-3.5! opacity-60" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/* -------------------------------------------------------------------------- */
/* Header bar                                                                 */
/* -------------------------------------------------------------------------- */

export function HeaderNavbar({
  showLogo = true,
  showMobileMenu = false,
  showSidebarTrigger = showMobileMenu,
  showStoreSelector = showMobileMenu,
  logoHref = "/profile",
  search,
}: {
  showLogo?: boolean;
  /** Store shell shorthand: sidebar trigger + store switcher. */
  showMobileMenu?: boolean;
  /** Requires a shadcn <SidebarProvider> ancestor. */
  showSidebarTrigger?: boolean;
  showStoreSelector?: boolean;
  logoHref?: string;
  /** Replaces the app page search (e.g. the docs search). */
  search?: React.ReactNode;
}) {
  const router = useRouter();
  const { actionButtons, setNavHeight } = useNavContext();

  const navRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (navRef.current) setNavHeight(navRef.current.clientHeight || 0);
  }, [setNavHeight]);

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card/90 px-3 backdrop-blur supports-backdrop-filter:bg-card/75 md:px-6"
    >
      {/* Left: mobile menu trigger + logo */}
      <div className="flex items-center gap-2">
        {showSidebarTrigger && (
          <SidebarTrigger className="size-8 text-muted-foreground md:hidden" />
        )}
        {showLogo && (
          <Link
            href={logoHref}
            className="inline-flex items-center"
            aria-label="EaseInv home"
          >
            <AppLogoFull size={112} className="max-md:hidden" />
            <AppLogo size={30} className="md:hidden" />
          </Link>
        )}
      </div>

      {/* Center: history arrows · search · page actions */}
      <div className="flex max-w-2xl flex-1 items-center gap-2 max-lg:max-w-lg max-md:hidden">
        <div className="flex items-center gap-1 max-lg:hidden">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            tooltip="Go back"
            aria-label="Go back"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.forward()}
            tooltip="Go forward"
            aria-label="Go forward"
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="min-w-0 flex-1">
          {search ?? <NavbarSearch />}
        </div>
        <div className="hidden items-center gap-2 lg:flex">{actionButtons}</div>
      </div>

      {/* Right: store switcher, notifications, account */}
      <div className="flex items-center gap-1">
        {showStoreSelector && <StoreSelector />}
        <NotificationBellButton />
        <Separator
          orientation="vertical"
          className="mx-1.5 h-6! self-center! data-vertical:self-center"
        />
        <ProfileDropdown />
      </div>
    </header>
  );
}

/** Page-level primary action rendered in the header (desktop). */
export const NavActionButton = (props: ButtonType) => (
  <Button variant="primary" {...props} />
);
