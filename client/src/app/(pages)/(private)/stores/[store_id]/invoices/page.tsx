import type { Metadata } from "next";
import { InvoiceListTable } from "@/components/modules/invoices/InvoiceListTable";
import { InvoiceSummarySection } from "@/components/modules/invoices/InvoiceSummarySection";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Invoices",
  description:
    "Track invoice status, monitor summaries, and manage the full invoice history for your store.",
};

export default function InvoicesPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Invoices"
        description="View and manage all your invoices"
      />

      <div className="space-y-6">
        <InvoiceSummarySection />

        <InvoiceListTable />
      </div>
    </StorePageContainer>
  );
}
