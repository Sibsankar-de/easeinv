"use client";

import { CloudOff } from "lucide-react";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

/** Shown by the online store pages until their data is available. */
export function LoadState({
  hasFailed,
  onRetry,
}: {
  hasFailed: boolean;
  onRetry: () => void;
}) {
  if (hasFailed) {
    return (
      <EmptyState
        icon={<CloudOff />}
        title="Your online store could not be loaded"
        description="Check your connection and try again."
        action={
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <StorePageContainer className="flex h-full flex-col pb-4 md:pb-6">
      <Skeleton className="min-h-0 flex-1 rounded-xl" />
    </StorePageContainer>
  );
}
