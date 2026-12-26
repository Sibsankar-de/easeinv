"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { buttonVariants } from "@/components/ui/button-variants";
import { PageHeading } from "@/components/ui/page-heading";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { WebBuilderMessageDto } from "@/types/dto/webBuilderDto";
import { cn } from "@/utils/cn";
import { toRequests } from "../shared/requests";
import { StoreStats } from "./StoreStats";
import { StoreSummary } from "./StoreSummary";

export function Overview({ messages }: { messages: WebBuilderMessageDto[] }) {
  const { basePath } = useStoreNavigation();
  const latest = toRequests(messages).at(-1);

  return (
    <StorePageContainer className="space-y-8">
      <PageHeading
        title="Online store"
        actions={
          <Link
            href="/docs/online-store"
            className={cn(buttonVariants({ variant: "outline", size: "md" }))}
          >
            <BookOpen />
            Guide
          </Link>
        }
      />
      {latest && (
        <StoreSummary
          request={latest}
          editorPath={`${basePath}/online-store/editor`}
        />
      )}
      <StoreStats />
    </StorePageContainer>
  );
}
