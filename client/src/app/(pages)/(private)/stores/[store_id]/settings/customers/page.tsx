import type { Metadata } from "next";
import { Users } from "lucide-react";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { CustomerSettingsComponent } from "@/components/modules/settings/CustomerSettingsComponent";

export const metadata: Metadata = {
  title: "Customer Settings",
  description:
    "Configure external customer registration and OTP-based authentication for your store.",
};

export default function CustomerSettingsPage() {
  return (
    <StorePageContainer>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Users className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-foreground">Customer Settings</h2>
          <p className="text-sm text-muted-foreground">
            Manage external customer registration and OTP authentication
          </p>
        </div>
      </div>

      <CustomerSettingsComponent />
    </StorePageContainer>
  );
}
