import type { Metadata } from "next";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { CouponForm } from "@/components/modules/coupons/CouponForm";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Create Coupon",
  description:
    "Create a new discount coupon with custom rules, discount rates, and category restrictions.",
};

export default function AddCouponPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Create Coupon"
        description="Add a new promotional coupon code for your store."
      />
      <CouponForm formFor="create" />
    </StorePageContainer>
  );
}
