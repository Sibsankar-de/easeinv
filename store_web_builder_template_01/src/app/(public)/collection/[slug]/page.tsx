import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getStoreConfig,
  getCollectionBySlug,
  getProducts,
  getCollections,
} from "@/services";
import { StoreImage } from "@/components/common/store-image";
import { PendingView } from "@/components/common/page-progress";
import { ProductCard } from "@/components/common/product-card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    sort?: "price-asc" | "price-desc" | "rating" | "latest";
  }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const collection = await getCollectionBySlug(slug);
  const store = await getStoreConfig();

  if (!collection) {
    return { title: "Collection Not Found" };
  }

  return {
    title: `${collection.name} | ${store.name}`,
    description:
      collection.description ?? `Explore ${collection.name} at ${store.name}`,
    openGraph: {
      title: `${collection.name} | ${store.name}`,
      description: collection.description ?? undefined,
      images: collection.thumbnailUrl ? [{ url: collection.thumbnailUrl }] : undefined,
    },
  };
}

async function CollectionProductsList({
  slug,
  collectionId,
  searchParams,
  currencySymbol,
}: {
  slug: string;
  collectionId: string;
  searchParams: Promise<{
    sort?: "price-asc" | "price-desc" | "rating" | "latest";
  }>;
  currencySymbol: string;
}) {
  const { sort } = await searchParams;
  const { items: products } = await getProducts({
    collectionId,
    sort,
  });

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-border/40 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-3.5" />
          <span>Sort By:</span>
          <div className="flex items-center gap-1.5 font-medium">
            <Link
              href={`/collection/${slug}?sort=latest`}
              className={`px-2 py-1 rounded transition-colors ${
                sort === "latest" || !sort
                  ? "bg-foreground/10 text-foreground font-semibold"
                  : "hover:text-foreground"
              }`}
            >
              Latest
            </Link>
            <Link
              href={`/collection/${slug}?sort=price-asc`}
              className={`px-2 py-1 rounded transition-colors ${
                sort === "price-asc"
                  ? "bg-foreground/10 text-foreground font-semibold"
                  : "hover:text-foreground"
              }`}
            >
              Price: Low to High
            </Link>
            <Link
              href={`/collection/${slug}?sort=price-desc`}
              className={`px-2 py-1 rounded transition-colors ${
                sort === "price-desc"
                  ? "bg-foreground/10 text-foreground font-semibold"
                  : "hover:text-foreground"
              }`}
            >
              Price: High to Low
            </Link>
            <Link
              href={`/collection/${slug}?sort=rating`}
              className={`px-2 py-1 rounded transition-colors ${
                sort === "rating"
                  ? "bg-foreground/10 text-foreground font-semibold"
                  : "hover:text-foreground"
              }`}
            >
              Top Rated
            </Link>
          </div>
        </div>

        <div className="text-right">
          <span>Showing {products.length} items</span>
        </div>
      </div>

      {products.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              currencySymbol={currencySymbol}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-12 text-center max-w-md mx-auto space-y-4">
          <p className="text-sm font-medium text-foreground">
            No products available in this collection.
          </p>
          <p className="text-xs text-muted-foreground">
            Check back soon or explore our other collections.
          </p>
          <Link href="/" className="inline-flex">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              <ArrowLeft className="size-3.5" />
              <span>Return to Catalog</span>
            </Button>
          </Link>
        </div>
      )}
    </>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-6">
      <PendingView />
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="space-y-3 rounded-xl border border-border/60 p-4"
        >
          <Skeleton className="aspect-[4/3] w-full rounded-lg" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </div>
  );
}

async function CollectionContent({
  params,
  searchParams,
}: CollectionPageProps) {
  const { slug } = await params;
  const [collection, store, { items: allCollections }] = await Promise.all([
    getCollectionBySlug(slug),
    getStoreConfig(),
    getCollections({ limit: 20 }),
  ]);

  if (!collection) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Breadcrumb>
          <BreadcrumbList className="text-xs">
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/#collections">Collections</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{collection.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {collection.thumbnailUrl && (
        <div className="relative mb-8 h-52 sm:h-64 w-full overflow-hidden rounded-2xl border border-border/70 bg-muted/40">
          <StoreImage
            src={collection.thumbnailUrl}
            alt={collection.name}
            priority
          />
        </div>
      )}

      <div className="border-b border-border/70 pb-8 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-xs font-mono uppercase tracking-widest"
            >
              Collection
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            {collection.name}
          </h1>
          {collection.description && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {collection.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allCollections.map((c) => {
            const isActive = c.slug === slug;
            return (
              <Link key={c.id} href={`/collection/${c.slug}`}>
                <Button
                  variant={isActive ? "default" : "outline"}
                  size="sm"
                  className="text-xs h-8"
                >
                  {c.name}
                </Button>
              </Link>
            );
          })}
        </div>
      </div>

      <Suspense fallback={<ProductGridSkeleton />}>
        <CollectionProductsList
          slug={slug}
          collectionId={collection.id}
          searchParams={searchParams}
          currencySymbol={store.currencySymbol}
        />
      </Suspense>
    </div>
  );
}

export default function CollectionPage({
  params,
  searchParams,
}: CollectionPageProps) {
  return (
    <div className="py-10 sm:py-16">
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ProductGridSkeleton />
          </div>
        }
      >
        <CollectionContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
