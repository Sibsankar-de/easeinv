import type { Metadata } from "next";
import { ShippingProfileDetailsView } from "@/components/modules/settings/shipping/ShippingProfileDetailsView";
import { StorePageContainer } from "@/components/layout/PageContainer";

export const metadata: Metadata = {
  title: "Manage Shipping Profile",
  description:
    "Manage delivery zones, postal codes, and custom rate rules for this shipping profile.",
};

export default function ManageShippingProfilePage() {
  return (
    <StorePageContainer>
      <ShippingProfileDetailsView />
    </StorePageContainer>
  );
}
