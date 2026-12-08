import type { Metadata } from "next";
import { StoreInfoComponent } from "@/components/modules/settings/StoreInfoComponent";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Store } from "lucide-react";

export const metadata: Metadata = {
  title: "General Settings",
  description:
    "Update store information, contact details, and business identity settings for this store.",
};

export default function GeneralSettings() {
  return (
    <StorePageContainer>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Store className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-foreground">Store Information</h2>
          <p className="text-sm text-muted-foreground">
            Update your store details and contact information
          </p>
        </div>
      </div>

      <StoreInfoComponent />
    </StorePageContainer>
  );
}
