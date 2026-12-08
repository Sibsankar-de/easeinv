import type { Metadata } from "next";
import { ProfileDetailsSection } from "@/components/modules/profile/ProfileDetailsSection";
import { StoreListSection } from "@/components/modules/profile/StoreListSection";
import { PageContainer } from "@/components/layout/PageContainer";
import { cn } from "@/utils/cn";
import { PageHeading } from "@/components/ui/page-heading";

export const metadata: Metadata = {
  title: "Profile and Stores",
  description:
    "Manage your account details, review your connected stores, and organize business stores in EaseInv.",
};

export default function ProfilePage() {
  return (
    <PageContainer>
      <PageHeading
        title="Profile & Stores"
        description="Manage your personal account details, review connected stores, and build new business storefronts."
      />

      <div className="space-y-8">
        {/* User Profile Section */}
        <ProfileDetailsSection />

        {/* Store list Section */}
        <StoreListSection />
      </div>
    </PageContainer>
  );
}
