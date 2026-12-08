import type { Metadata } from "next";
import { CreateBillPage } from "@/components/modules/create-bill/CreateBillPage";
import { StorePageContainer } from "@/components/layout/PageContainer";
import React, { Suspense } from "react";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Create Invoice",
  description:
    "Create, review, and generate professional invoices for your customers from your store.",
};

export default function BillingPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Create New Invoice"
        description="Generate a professional invoice for your client"
      />

      <div className="bg-card rounded-xl p-8 ring-1 ring-foreground/10">
        {/* Billing sector */}
        <Suspense fallback={null}>
          <CreateBillPage />
        </Suspense>
      </div>
    </StorePageContainer>
  );
}
