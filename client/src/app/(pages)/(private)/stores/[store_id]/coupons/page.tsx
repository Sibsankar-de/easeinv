import type { Metadata } from "next";
import { CouponListTable } from "@/components/modules/coupons/CouponListTable";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Coupons",
  description:
    "View, create, and manage discount coupons and promotional offers for your store.",
};

export default function CouponsPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Coupons & Discounts"
        description="Create and manage promotional discount coupons for your store."
      />

      <CouponListTable />
    </StorePageContainer>
  );
}
