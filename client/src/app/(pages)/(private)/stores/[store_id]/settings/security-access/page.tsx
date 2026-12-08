import type { Metadata } from "next";
import { SecurityAccessSettingsPage } from "@/components/modules/settings/SecurityAccessSettingsPage";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Lock } from "lucide-react";
import React from "react";

export const metadata: Metadata = {
  title: "Security & Access | Store Settings",
  description:
    "Manage user roles, permissions, and security settings for your store.",
};

export default function SecurityAccessSettings() {
  return (
    <StorePageContainer>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-success/10 rounded-lg flex items-center justify-center">
          <Lock className="w-5 h-5 text-success" />
        </div>
        <div>
          <h2 className="text-foreground text-lg font-semibold font-sans">
            Security & Access Settings
          </h2>
          <p className="text-sm text-muted-foreground font-sans">
            Manage who can access and manage your store, and configure security options.
          </p>
        </div>
      </div>

      <SecurityAccessSettingsPage />
    </StorePageContainer>
  );
}
