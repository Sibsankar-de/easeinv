import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { ProfileSettingsSection } from "@/components/modules/profile/ProfileSettingsSection";
import { TextLink } from "@/components/ui/text-link";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Profile Settings",
  description:
    "Manage your personal account details, update username, and reset your password in EaseInv.",
};

export default function ProfileSettingsPage() {
  return (
    <PageContainer>
      <div className="mb-6">
        <TextLink
          href="/profile"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Profile
        </TextLink>
      </div>

      <PageHeading
        title="Profile Settings"
        description="Manage your account information, public profile identity, and security credentials."
      />

      <ProfileSettingsSection />
    </PageContainer>
  );
}
