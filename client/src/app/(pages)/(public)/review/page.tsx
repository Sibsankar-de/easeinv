import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PublicReviewForm } from "@/components/modules/reviews/PublicReviewForm";
import { Loader } from "@/components/ui/loader";
import { PrimaryBox } from "@/components/ui/primary-box";
import { getParam, type SearchParams } from "@/utils/get-param";

export const metadata: Metadata = {
  title: "Rate & Review Your Order",
  description:
    "Share your rating and review for products from your completed order.",
};

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const token = getParam(params, "token");

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-12 bg-background">
      <Suspense
        fallback={
          <PrimaryBox className="max-w-2xl w-full mx-auto p-8 text-center">
            <div className="flex flex-col items-center py-6">
              <Loader
                className="border-primary/15 border-t-primary mb-4"
                size={40}
                stroke={3}
              />
              <p className="text-sm text-muted-foreground">Loading...</p>
            </div>
          </PrimaryBox>
        }
      >
        <PublicReviewForm token={token} />
      </Suspense>
    </main>
  );
}
