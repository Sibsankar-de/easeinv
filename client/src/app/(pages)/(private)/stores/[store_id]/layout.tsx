import type { Metadata } from "next";
import { cookies } from "next/headers";
import React from "react";
import { AppSidebar, HeaderNavbar } from "@/components/modules/navbar/Navbar";
import { StoreContentProvider } from "@/components/modules/store/StoreContentProvider";
import { StoreContextProvider } from "@/components/modules/store/storeContext";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export const metadata: Metadata = {
  title: {
    default: "Store Dashboard",
    template: "%s | EaseInv",
  },
  description:
    "Manage invoices, products, customers, and store settings from your EaseInv business store dashboard.",
};

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <StoreContextProvider>
      <SidebarProvider
        defaultOpen={defaultOpen}
        className="h-svh overflow-hidden"
      >
        <AppSidebar />
        <SidebarInset className="min-w-0 overflow-hidden">
          <HeaderNavbar showLogo={false} showMobileMenu />
          <main className="flex-1 overflow-y-auto">
            <StoreContentProvider>{children}</StoreContentProvider>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </StoreContextProvider>
  );
}
