import type { Metadata } from "next";
import { Globe } from "lucide-react";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { OnlineStoreSettingsComponent } from "@/components/modules/settings/OnlineStoreSettingsComponent";

export const metadata: Metadata = {
  title: "Online Store Settings",
  description:
    "Manage the favicon, contact details, and search listing of your online store.",
};

export default function OnlineStoreSettingsPage() {
  return (
    <StorePageContainer>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Globe className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-foreground">Online Store</h2>
          <p className="text-sm text-muted-foreground">
            Manage your online store&apos;s branding and editor preferences
          </p>
        </div>
      </div>

      <OnlineStoreSettingsComponent />
    </StorePageContainer>
  );
}
