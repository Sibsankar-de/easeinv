"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  FileText,
  Globe,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  Star,
  Ticket,
  Users,
} from "lucide-react";
import { NavMenuType } from "@/types/NavMenuTypes";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";

/** A sub-navigation entry. `href` is store-relative and may carry a `?tab=` query. */
type NavSubItem = {
  id: string;
  label: string;
  href: string;
  /** Active when this returns true for the store-relative path + `tab` param. */
  isActive: (path: string, tab: string | null) => boolean;
};

type StoreNavItem = NavMenuType & { items?: NavSubItem[] };

const storeItems: StoreNavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, basePath: "/dashboard" },
  { id: "orders", label: "Orders", icon: ShoppingBag, basePath: "/orders" },
  { id: "billing", label: "Create Bill", icon: Receipt, basePath: "/billing" },
  {
    id: "invoices",
    label: "Invoices",
    icon: FileText,
    basePath: "/invoices",
    items: [
      {
        id: "issued",
        label: "Issued",
        href: "/invoices",
        isActive: (path, tab) => path === "/invoices" && tab !== "drafts",
      },
      {
        id: "drafts",
        label: "Drafts",
        href: "/invoices?tab=drafts",
        isActive: (path, tab) => path === "/invoices" && tab === "drafts",
      },
    ],
  },
  { id: "customers", label: "Customers", icon: Users, basePath: "/customers" },
  { id: "reviews", label: "Reviews", icon: Star, basePath: "/reviews" },
  {
    id: "inventory",
    label: "Inventory",
    icon: Package,
    basePath: "/inventory",
    items: [
      {
        id: "products",
        label: "Products",
        href: "/inventory",
        isActive: (path, tab) =>
          (path === "/inventory" && tab !== "categories") ||
          path.startsWith("/inventory/product/"),
      },
      {
        id: "categories",
        label: "Categories",
        href: "/inventory?tab=categories",
        isActive: (path, tab) => path === "/inventory" && tab === "categories",
      },
      {
        id: "collections",
        label: "Collections",
        href: "/inventory/collections",
        isActive: (path) => path === "/inventory/collections",
      },
      {
        id: "add-product",
        label: "Add product",
        href: "/inventory/add-product",
        isActive: (path) => path === "/inventory/add-product",
      },
    ],
  },
  {
    id: "coupons",
    label: "Coupons",
    icon: Ticket,
    basePath: "/coupons",
    items: [
      {
        id: "all-coupons",
        label: "All coupons",
        href: "/coupons",
        isActive: (path) => path === "/coupons" || /^\/coupons\/[^/]+\/edit$/.test(path),
      },
      {
        id: "create-coupon",
        label: "Create coupon",
        href: "/coupons/add-coupon",
        isActive: (path) => path === "/coupons/add-coupon",
      },
    ],
  },
];

const salesChannelItems: StoreNavItem[] = [
  {
    id: "online-store",
    label: "Online store",
    icon: Globe,
    basePath: "/online-store",
    items: [
      {
        id: "online-store-overview",
        label: "Overview",
        href: "/online-store",
        isActive: (path) => path === "/online-store",
      },
      {
        id: "online-store-editor",
        label: "Editor",
        href: "/online-store/editor",
        isActive: (path) => path === "/online-store/editor",
      },
    ],
  },
];

const navGroups = [
  { label: "Store", items: storeItems },
  { label: "Sales channels", items: salesChannelItems },
];

export const storeMenuItems = navGroups.flatMap((group) => group.items);

export const isRouteActive = (currentPath: string, targetPath: string) =>
  currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);

/** Primary store navigation (shadcn Sidebar) with collapsible sub-navigation. */
export const SideNavMenu = () => {
  const { storeId } = useStoreNavigation();
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const { isMobile, setOpenMobile } = useSidebar();

  const storeBase = `/stores/${storeId}`;
  const storePath = pathname.startsWith(storeBase)
    ? pathname.slice(storeBase.length) || "/"
    : pathname;
  const closeOnMobile = () => isMobile && setOpenMobile(false);

  return navGroups.map((group) => (
    <SidebarGroup key={group.label}>
      <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => {
            const href = `${storeBase}${item.basePath}`;
            const Icon = item.icon;
            const sectionActive = isRouteActive(pathname, href);

            const button = (
              <SidebarMenuButton
                isActive={sectionActive}
                tooltip={item.label}
                render={<Link href={href} onClick={closeOnMobile} />}
              >
                <Icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            );

            if (!item.items?.length) {
              return <SidebarMenuItem key={item.id}>{button}</SidebarMenuItem>;
            }

            return (
              // Re-keyed on section change so the active section opens automatically.
              <Collapsible
                key={`${item.id}-${sectionActive}`}
                defaultOpen={sectionActive}
                render={<SidebarMenuItem />}
              >
                {button}
                <CollapsibleTrigger
                  render={
                    <SidebarMenuAction
                      aria-label={`Toggle ${item.label} menu`}
                      className="data-panel-open:rotate-90"
                    />
                  }
                >
                  <ChevronRight />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items.map((sub) => (
                      <SidebarMenuSubItem key={sub.id}>
                        <SidebarMenuSubButton
                          isActive={sub.isActive(storePath, tab)}
                          render={
                            <Link href={`${storeBase}${sub.href}`} onClick={closeOnMobile} />
                          }
                        >
                          <span>{sub.label}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
};
