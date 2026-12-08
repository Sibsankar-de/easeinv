"use client";

import { Package, FolderTree } from "lucide-react";
import { Tabs, TabContent, TabItem } from "@/components/ui/tabs";
import { PageHeading } from "@/components/ui/page-heading";
import { useUrlTab } from "@/hooks/use-url-tab";
import { InventoryProductList } from "./InventoryProductList";
import { InventoryCategoryList } from "./InventoryCategoryList";

const inventoryTabs: TabItem[] = [
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: FolderTree },
];

export function InventoryMainView() {
  const [activeTab, setActiveTab] = useUrlTab(
    ["products", "categories"] as const,
    "products",
  );

  return (
    <div>
      <PageHeading
        title="Inventory"
        description="Manage your product catalog, categories, and stock pricing"
      />

      {/* Main Tabs */}
      <Tabs tabs={inventoryTabs} activeTab={activeTab} onChange={(id: string) => setActiveTab(id as "products" | "categories")}>
        <TabContent tabId="products">
          <InventoryProductList />
        </TabContent>
        <TabContent tabId="categories">
          <InventoryCategoryList />
        </TabContent>
      </Tabs>
    </div>
  );
}
