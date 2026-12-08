import { CustomerDetailsView } from "@/components/modules/customers/CustomerDetailsView";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Metadata } from "next";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Customer Details",
  description: "View detailed customer information and invoice history.",
};

export default function CustomerDetailsPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Customer Details"
        description="View customer profile and recent billing activity"
      />

      <CustomerDetailsView />
    </StorePageContainer>
  );
}
