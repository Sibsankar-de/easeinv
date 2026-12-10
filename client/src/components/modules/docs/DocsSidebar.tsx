"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, House } from "lucide-react";
import { SidebarBrand } from "../navbar/SidebarBrand";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { docsNav } from "@/constants/docs-nav";

/**
 * Documentation sidebar (shadcn Sidebar). Pages with in-depth sub-pages expand
 * into them; the section is opened automatically while you are inside it.
 */
export function DocsSidebar() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const closeOnMobile = () => isMobile && setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarBrand href="/" badge="Docs" />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname === "/docs"}
                  tooltip="Docs home"
                  render={<Link href="/docs" onClick={closeOnMobile} />}
                >
                  <House />
                  <span>Docs home</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {docsNav.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.pages.map((page) => {
                  const Icon = page.icon;
                  const children = page.children ?? [];
                  const inSection =
                    pathname === page.href || children.some((c) => c.href === pathname);

                  const button = (
                    <SidebarMenuButton
                      isActive={pathname === page.href}
                      tooltip={page.title}
                      render={<Link href={page.href} onClick={closeOnMobile} />}
                    >
                      <Icon />
                      <span>{page.title}</span>
                    </SidebarMenuButton>
                  );

                  if (children.length === 0) {
                    return <SidebarMenuItem key={page.href}>{button}</SidebarMenuItem>;
                  }

                  return (
                    <Collapsible
                      key={`${page.href}-${inSection}`}
                      defaultOpen={inSection}
                      render={<SidebarMenuItem />}
                    >
                      {button}
                      <CollapsibleTrigger
                        render={
                          <SidebarMenuAction
                            aria-label={`Toggle ${page.title} pages`}
                            className="data-panel-open:rotate-90"
                          />
                        }
                      >
                        <ChevronRight />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {children.map((child) => (
                            <SidebarMenuSubItem key={child.href}>
                              <SidebarMenuSubButton
                                isActive={pathname === child.href}
                                render={<Link href={child.href} onClick={closeOnMobile} />}
                              >
                                <span>{child.title}</span>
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
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Back to app"
              render={<Link href="/profile" onClick={closeOnMobile} />}
            >
              <ChevronLeft />
              <span>Back to app</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
