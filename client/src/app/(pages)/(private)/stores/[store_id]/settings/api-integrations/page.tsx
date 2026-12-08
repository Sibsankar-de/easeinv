import type { Metadata } from "next";
import { IntegrationsSettingsPage } from "@/components/modules/settings/IntegrationsSettingsPage";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Cable } from "lucide-react";
import React from "react";

export const metadata: Metadata = {
  title: "Integrations & API Keys",
  description:
    "Manage API keys and connect your store with external platforms and tools.",
};

export default function IntegrationsSettings() {
  return (
    <StorePageContainer>
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
          <Cable className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-foreground text-lg font-semibold">
            API Keys & Integrations
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your API keys and connect other platforms to access your
            store data.
          </p>
        </div>
      </div>

      <IntegrationsSettingsPage />
    </StorePageContainer>
  );
}
