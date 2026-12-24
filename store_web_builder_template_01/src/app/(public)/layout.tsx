import { Suspense } from "react";
import { getCollections, getStoreConfig } from "@/services";
import { StoreHeader } from "@/components/common/store-header";
import { StoreFooter } from "@/components/common/store-footer";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [store, { items: collections }] = await Promise.all([
    getStoreConfig(),
    getCollections({ limit: 12 }),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-brand/15 selection:text-brand">
      <Suspense
        fallback={
          <header className="sticky top-0 z-40 h-[93px] w-full border-b border-border/80 bg-background/95 backdrop-blur-md" />
        }
      >
        <StoreHeader
          storeName={store.name}
          announcementText={store.announcementText}
          collections={collections}
        />
      </Suspense>
      <main className="flex-1">{children}</main>
      <StoreFooter
        storeName={store.name}
        contactEmail={store.contact.email}
        supportPhone={store.contact.phone}
        collections={collections}
      />
    </div>
  );
}
