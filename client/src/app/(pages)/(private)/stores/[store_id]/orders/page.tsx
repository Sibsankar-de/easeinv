import type { Metadata } from "next";
import { OrderListTable } from "@/components/modules/orders/OrderListTable";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Orders",
  description:
    "Track order lifecycle states, manage customer orders, dispatch delivery details, and inspect order details.",
};

export default function OrdersPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Orders"
        description="Track and manage customer orders and fulfillment"
      />

      <div className="space-y-6">
        <OrderListTable />
      </div>
    </StorePageContainer>
  );
}
