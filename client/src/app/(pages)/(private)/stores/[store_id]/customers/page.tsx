import type { Metadata } from "next";
import { CustomerListTable } from "@/components/modules/customers/CustomerListTable";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Customers",
  description:
    "View, search, and manage customer records connected to your store's billing activity.",
};

export default function CustomersPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Customers"
        description="View and manage all your Customers"
      />

      {/* Stats */}
      {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-card rounded-xl p-6 ring-1 ring-foreground/10">
          <p className="text-muted-foreground mb-1">Total Paid</p>
          <h2 className="text-foreground mb-2">$18,500.00</h2>
          <p className="text-success text-sm">124 invoices</p>
        </div>
        <div className="bg-card rounded-xl p-6 ring-1 ring-foreground/10">
          <p className="text-muted-foreground mb-1">Pending Payment</p>
          <h2 className="text-foreground mb-2">$35,700.00</h2>
          <p className="text-warning text-sm">86 invoices</p>
        </div>
        <div className="bg-card rounded-xl p-6 ring-1 ring-foreground/10">
          <p className="text-muted-foreground mb-1">Overdue</p>
          <h2 className="text-foreground mb-2">$6,100.00</h2>
          <p className="text-destructive text-sm">18 invoices</p>
        </div>
      </div> */}

      <CustomerListTable />
    </StorePageContainer>
  );
}
