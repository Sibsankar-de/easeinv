import type { Metadata } from "next";
import { CouponForm } from "@/components/modules/coupons/CouponForm";
import { StorePageContainer } from "@/components/layout/PageContainer";
import React from "react";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Edit Coupon",
  description:
    "Update discount rules, limits, and category settings for an existing coupon.",
};

export default function CouponEditPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Edit Coupon"
        description="Update coupon rules and applicability."
      />
      <CouponForm formFor="edit" />
    </StorePageContainer>
  );
}
