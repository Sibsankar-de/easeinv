import { cache } from "react";
import { easeinvFetch, hasEaseinvConfig, isUuid } from "@/lib/easeinv-api";
import type {
  EaseinvCollectionDTO,
  EaseinvCollectionRefDTO,
  EaseinvPaginatedResult,
  EaseinvProductDetailDTO,
  EaseinvProductReviewsResponseDTO,
  EaseinvProductSummaryDTO,
  ProductCollectionDTO,
  ProductDTO,
  ProductListResponseDTO,
  ProductReviewDTO,
} from "@/types";

function resolveSellingPrice(
  product: Pick<EaseinvProductSummaryDTO, "pricePerQuantity" | "mrp">
): number {
  const firstTier = product.pricePerQuantity?.[0];
  if (firstTier && firstTier.price >= 0) {
    return firstTier.quantity > 0
      ? Number((firstTier.price / firstTier.quantity).toFixed(2))
      : firstTier.price;
  }
  return product.mrp ?? 0;
}

function mapCollectionRef(
  collection: EaseinvCollectionRefDTO
): ProductCollectionDTO {
  return {
    id: collection.id,
    name: collection.name,
    slug: collection.slug,
    thumbnailUrl: collection.thumbnailUrl,
  };
}

function mapCollection(collection: EaseinvCollectionDTO): ProductCollectionDTO {
  return {
    id: collection.id,
    name: collection.name,
    slug: collection.slug,
    description: collection.description,
    thumbnailUrl: collection.thumbnailUrl,
    productCount: collection.productCount,
  };
}

function mapProductSummary(product: EaseinvProductSummaryDTO): ProductDTO {
  const compareAtPrice =
    product.mrp && product.mrp > product.price ? product.mrp : null;

  return {
    id: product.id,
    storeId: "",
    title: product.name,
    slug: product.slug || product.id,
    description: product.shortDescription ?? "",
    shortDescription: product.shortDescription ?? undefined,
    price: product.price,
    compareAtPrice,
    sku: product.sku,
    stockQuantity: Math.max(product.totalStock, 0),
    isAvailable: product.stockStatus !== "OUT_OF_STOCK",
    isFeatured: false,
    collections: (product.collections ?? []).map(mapCollectionRef),
    tags: [],
    images: [
      {
        id: `thumbnail-${product.id}`,
        url: product.thumbnailUrl || "/file.svg",
        altText: product.name,
        isPrimary: true,
        sortOrder: 1,
      },
    ],
    variants: [],
    averageRating: product.reviewCount > 0 ? product.averageRating : undefined,
    totalReviews: product.reviewCount,
    createdAt: product.createdAt,
    updatedAt: product.createdAt,
  };
}

function mapProductDetail(product: EaseinvProductDetailDTO): ProductDTO {
  const sellingPrice = resolveSellingPrice(product);
  const compareAtPrice =
    product.mrp && product.mrp > sellingPrice ? product.mrp : null;
  const sortedImages = [...(product.images ?? [])].sort(
    (a, b) => a.priority - b.priority
  );

  return {
    id: product.id,
    storeId: product.storeId,
    title: product.name,
    slug: product.slug || product.id,
    description: product.description ?? product.shortDescription ?? "",
    shortDescription: product.shortDescription ?? undefined,
    price: sellingPrice,
    compareAtPrice,
    sku: product.sku,
    barcode: product.gtin ?? undefined,
    stockQuantity: product.trackInventory ? product.totalStock : Math.max(product.totalStock, 0),
    isAvailable: product.stockStatus !== "OUT_OF_STOCK",
    isFeatured: false,
    collections: (product.collections ?? []).map(mapCollectionRef),
    tags: product.seo?.keywords ?? [],
    images:
      sortedImages.length > 0
        ? sortedImages.map((img, index) => ({
            id: img.id,
            url: img.url,
            altText: img.name || product.name,
            isPrimary: index === 0,
            sortOrder: img.priority,
          }))
        : [
            {
              id: `placeholder-${product.id}`,
              url: "/file.svg",
              altText: product.name,
              isPrimary: true,
              sortOrder: 1,
            },
          ],
    variants: (product.variants ?? []).map((variant) => ({
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku ?? product.sku,
      title: variant.title,
      price: variant.price,
      compareAtPrice,
      stock: variant.stock,
      attributes: variant.options ?? {},
      barcode: variant.gtin ?? undefined,
      isAvailable: !product.trackInventory || variant.stock > 0,
    })),
    averageRating: product.reviewCount > 0 ? product.averageRating : undefined,
    totalReviews: product.reviewCount,
    seo: {
      title: product.seo?.title,
      description: product.seo?.description,
    },
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function mapSortParams(
  sort?: "price-asc" | "price-desc" | "rating" | "latest"
): { sortBy: string; sortOrder: "asc" | "desc" } {
  switch (sort) {
    case "price-asc":
      return { sortBy: "mrp", sortOrder: "asc" };
    case "price-desc":
      return { sortBy: "mrp", sortOrder: "desc" };
    case "rating":
      return { sortBy: "averageRating", sortOrder: "desc" };
    case "latest":
    default:
      return { sortBy: "createdAt", sortOrder: "desc" };
  }
}

export const getProductById = cache(
  async (productId: string): Promise<ProductDTO | null> => {
    if (!hasEaseinvConfig() || !isUuid(productId)) {
      return null;
    }

    try {
      const detail = await easeinvFetch<EaseinvProductDetailDTO>(
        `/api/v1/inventory/products/${encodeURIComponent(productId)}`,
        { next: { revalidate: 60, tags: [`product-${productId}`] } }
      );
      return mapProductDetail(detail);
    } catch {
      return null;
    }
  }
);

export const getRawProductById = cache(
  async (productId: string): Promise<EaseinvProductDetailDTO | null> => {
    if (!hasEaseinvConfig() || !isUuid(productId)) {
      return null;
    }

    try {
      return await easeinvFetch<EaseinvProductDetailDTO>(
        `/api/v1/inventory/products/${encodeURIComponent(productId)}`,
        { next: { revalidate: 60, tags: [`product-${productId}`] } }
      );
    } catch {
      return null;
    }
  }
);

export const getProducts = cache(
  async (options?: {
    collectionId?: string;
    collectionSlug?: string;
    sort?: "price-asc" | "price-desc" | "rating" | "latest";
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ProductListResponseDTO> => {
    if (!hasEaseinvConfig()) {
      return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 };
    }

    let resolvedCollectionId = options?.collectionId;
    if (!resolvedCollectionId && options?.collectionSlug) {
      const collection = await getCollectionBySlug(options.collectionSlug);
      if (!collection) {
        return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 };
      }
      resolvedCollectionId = collection.id;
    }

    const { sortBy, sortOrder } = mapSortParams(options?.sort);
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;

    const paginated = await easeinvFetch<
      EaseinvPaginatedResult<EaseinvProductSummaryDTO>
    >("/api/v1/inventory/products", {
      query: {
        page,
        limit,
        query: options?.search,
        collectionId: resolvedCollectionId,
        sortBy,
        sortOrder,
      },
      next: { revalidate: 60, tags: ["products"] },
    });

    const items = paginated.docs.map(mapProductSummary);

    return {
      items,
      total: paginated.totalDocs,
      page: paginated.page,
      pageSize: paginated.limit,
      totalPages: paginated.totalPages,
    };
  }
);

export const searchProducts = cache(
  async (query: string): Promise<ProductDTO[]> => {
    if (!hasEaseinvConfig() || !query.trim()) {
      return [];
    }

    const summaries = await easeinvFetch<EaseinvProductSummaryDTO[]>(
      "/api/v1/inventory/products/search",
      {
        query: { query: query.trim() },
        cache: "no-store",
      }
    );

    return summaries.map(mapProductSummary);
  }
);

export const getProductBySlug = cache(
  async (slugOrId: string): Promise<ProductDTO | null> => {
    if (!hasEaseinvConfig() || !slugOrId.trim()) {
      return null;
    }

    try {
      const detail = await easeinvFetch<EaseinvProductDetailDTO>(
        `/api/v1/inventory/products/${encodeURIComponent(slugOrId.trim())}`,
        { next: { revalidate: 60, tags: [`product-${slugOrId.trim()}`] } }
      );
      return mapProductDetail(detail);
    } catch {
      return null;
    }
  }
);

export const getRelatedProducts = cache(
  async (productId: string, limit = 3): Promise<ProductDTO[]> => {
    if (!hasEaseinvConfig()) {
      return [];
    }

    const current = await getProductById(productId);
    const collectionId = current?.collections[0]?.id;

    const { items } = await getProducts({
      collectionId,
      limit: limit + 1,
    });

    const filtered = items.filter((item) => item.id !== productId);
    if (filtered.length >= limit || !collectionId) {
      return filtered.slice(0, limit);
    }

    const { items: allItems } = await getProducts({ limit: limit + 4 });
    const extras = allItems.filter(
      (item) =>
        item.id !== productId && !filtered.some((existing) => existing.id === item.id)
    );

    return [...filtered, ...extras].slice(0, limit);
  }
);

export interface CollectionListResponseDTO {
  items: ProductCollectionDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const getCollections = cache(
  async (options?: {
    page?: number;
    limit?: number;
    query?: string;
    sortBy?: "name" | "createdAt" | "updatedAt";
    sortOrder?: "asc" | "desc";
  }): Promise<CollectionListResponseDTO> => {
    const empty: CollectionListResponseDTO = {
      items: [],
      total: 0,
      page: 1,
      pageSize: options?.limit ?? 20,
      totalPages: 0,
    };

    if (!hasEaseinvConfig()) {
      return empty;
    }

    try {
      const paginated = await easeinvFetch<
        EaseinvPaginatedResult<EaseinvCollectionDTO>
      >("/api/v1/inventory/collections", {
        query: {
          page: options?.page ?? 1,
          limit: options?.limit ?? 20,
          query: options?.query,
          sortBy: options?.sortBy ?? "createdAt",
          sortOrder: options?.sortOrder ?? "desc",
        },
        next: { revalidate: 300, tags: ["collections"] },
      });

      return {
        items: paginated.docs.map(mapCollection),
        total: paginated.totalDocs,
        page: paginated.page,
        pageSize: paginated.limit,
        totalPages: paginated.totalPages,
      };
    } catch {
      return empty;
    }
  }
);

export const getCollectionBySlug = cache(
  async (slugOrId: string): Promise<ProductCollectionDTO | null> => {
    if (!hasEaseinvConfig() || !slugOrId.trim()) {
      return null;
    }

    try {
      const collection = await easeinvFetch<EaseinvCollectionDTO>(
        `/api/v1/inventory/collections/${encodeURIComponent(slugOrId.trim())}`,
        { next: { revalidate: 300, tags: [`collection-${slugOrId.trim()}`] } }
      );
      return mapCollection(collection);
    } catch {
      return null;
    }
  }
);

export interface ProductReviewsResult {
  averageRating: number;
  totalReviews: number;
  ratingBreakdown: Record<"1" | "2" | "3" | "4" | "5", number>;
  reviews: ProductReviewDTO[];
  page: number;
  totalPages: number;
}

export const getProductReviews = cache(
  async (
    productId: string,
    options?: {
      page?: number;
      limit?: number;
      rating?: number;
      sortBy?: "createdAt" | "rating";
      sortOrder?: "asc" | "desc";
    }
  ): Promise<ProductReviewsResult> => {
    const empty: ProductReviewsResult = {
      averageRating: 0,
      totalReviews: 0,
      ratingBreakdown: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
      reviews: [],
      page: 1,
      totalPages: 0,
    };

    if (!hasEaseinvConfig() || !isUuid(productId)) {
      return empty;
    }

    try {
      const response = await easeinvFetch<EaseinvProductReviewsResponseDTO>(
        `/api/v1/inventory/products/${encodeURIComponent(productId)}/reviews`,
        {
          query: {
            page: options?.page ?? 1,
            limit: options?.limit ?? 10,
            rating: options?.rating,
            sortBy: options?.sortBy ?? "createdAt",
            sortOrder: options?.sortOrder ?? "desc",
          },
          next: { revalidate: 60, tags: [`product-reviews-${productId}`] },
        }
      );

      return {
        averageRating: response.summary.averageRating,
        totalReviews: response.summary.totalReviews,
        ratingBreakdown: response.summary.ratingBreakdown,
        reviews: response.docs.map((review) => ({
          id: review.id,
          productId: review.productId,
          customerName: review.customerName,
          rating: review.rating,
          title: review.title,
          comment: review.comment,
          createdAt: review.createdAt,
          isVerifiedPurchase: review.isVerifiedPurchase,
        })),
        page: response.page,
        totalPages: response.totalPages,
      };
    } catch {
      return empty;
    }
  }
);
