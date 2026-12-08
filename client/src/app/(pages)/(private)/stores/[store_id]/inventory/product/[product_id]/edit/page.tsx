import type { Metadata } from "next";
import { ProductForm } from "@/components/modules/inventory/ProductForm";
import { StorePageContainer } from "@/components/layout/PageContainer";
import React from "react";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Edit Product",
  description:
    "Update product information, pricing, and inventory settings for an existing item.",
};

export default function ProductEditPage() {
  return (
    <StorePageContainer>
      <PageHeading title="Edit product" />
      <ProductForm formFor="edit" />
    </StorePageContainer>
  );
}
