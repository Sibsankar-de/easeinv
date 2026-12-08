import type { Metadata } from "next";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { ProductForm } from "@/components/modules/inventory/ProductForm";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Add Product",
  description:
    "Add a new product to your store inventory with pricing, stock, and category details.",
};

export default function AddProductPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Add new product"
        description="Add new product in your inventory."
      />
      <ProductForm formFor="create" />
    </StorePageContainer>
  );
}
