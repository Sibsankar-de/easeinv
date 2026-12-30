"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  Cable,
  ChevronsUpDown,
  CreditCard,
  FileText,
  Globe,
  Lock,
  Settings,
  Truck,
  Users,
} from "lucide-react";
import { NavMenuType } from "@/types/NavMenuTypes";
import { useStoreNavigation } from "@/hooks/store-navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { isRouteActive } from "./SideNavMenu";
import { cn } from "@/utils/cn";

export const settingsMenuItems: NavMenuType[] = [
  { id: "general", basePath: "/settings/general", label: "General", icon: Settings },
  { id: "invoice", basePath: "/settings/invoice", label: "Invoice", icon: FileText },
  { id: "inventory", basePath: "/settings/inventory", label: "Inventory", icon: Archive },
  { id: "customers", basePath: "/settings/customers", label: "Customers", icon: Users },
  { id: "online-store", basePath: "/settings/online-store", label: "Online store", icon: Globe },
  { id: "shipping", basePath: "/settings/shipping", label: "Shipping", icon: Truck },
  { id: "billing", basePath: "/settings/billing", label: "Billing", icon: CreditCard },
  { id: "security-access", basePath: "/settings/security-access", label: "Security & access", icon: Lock },
  { id: "api-integrations", basePath: "/settings/api-integrations", label: "API & Integrations", icon: Cable },
];

/** Sidebar footer: "Settings" opens a menu of store settings sections. */
export const SettingsNavDropdown = () => {
  const { storeId } = useStoreNavigation();
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const inSettings = isRouteActive(pathname, `/stores/${storeId}/settings`);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                isActive={inSettings}
                tooltip="Settings"
                className="data-popup-open:bg-sidebar-accent"
              />
            }
          >
            <Settings />
            <span>Settings</span>
            <ChevronsUpDown className="ml-auto opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
            className="w-56"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>Store settings</DropdownMenuLabel>
              {settingsMenuItems.map((item) => {
                const href = `/stores/${storeId}${item.basePath}`;
                const Icon = item.icon;
                const active = isRouteActive(pathname, href);
                return (
                  <DropdownMenuItem
                    key={item.id}
                    className={cn(active && "bg-accent text-accent-foreground")}
                    render={
                      <Link
                        href={href}
                        onClick={() => isMobile && setOpenMobile(false)}
                      />
                    }
                  >
                    <Icon />
                    {item.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
