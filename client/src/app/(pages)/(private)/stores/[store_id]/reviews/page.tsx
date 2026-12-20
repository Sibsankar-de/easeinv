import type { Metadata } from "next";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { PageHeading } from "@/components/ui/page-heading";
import { ReviewsDashboard } from "@/components/modules/reviews/ReviewsDashboard";

export const metadata: Metadata = {
  title: "Reviews",
  description:
    "View average product ratings, rating distribution, and verified customer reviews across your store.",
};

export default function ReviewsPage() {
  return (
    <StorePageContainer>
      <PageHeading
        title="Ratings & Reviews"
        description="Monitor product ratings and manage verified customer feedback"
      />
      <ReviewsDashboard />
    </StorePageContainer>
  );
}
