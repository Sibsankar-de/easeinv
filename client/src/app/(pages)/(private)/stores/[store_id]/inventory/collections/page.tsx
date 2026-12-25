import type { Metadata } from "next";
import { StorePageContainer } from "@/components/layout/PageContainer";
import { CollectionListView } from "@/components/modules/inventory/CollectionListView";

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Create and manage product collections and their imagery for this store.",
};

export default function CollectionsPage() {
  return (
    <StorePageContainer>
      <CollectionListView />
    </StorePageContainer>
  );
}
