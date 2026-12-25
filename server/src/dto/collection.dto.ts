import { Collection } from "@prisma/client";

export const collectionInclude = {
  thumbnailImage: {
    select: {
      id: true,
      url: true,
      name: true,
    },
  },
  _count: {
    select: {
      products: true,
    },
  },
} as const;

export const collectionRefSelect = {
  id: true,
  name: true,
  slug: true,
  thumbnailImage: {
    select: {
      url: true,
    },
  },
} as const;

export type CollectionWithRelations = Collection & {
  thumbnailImage: { id: string; url: string; name: string } | null;
  _count: { products: number };
};

export type CollectionRefInput = {
  id: string;
  name: string;
  slug: string;
  thumbnailImage: { url: string } | null;
};

export interface CollectionDto {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnailImageId: string | null;
  thumbnailUrl: string | null;
  thumbnailName: string | null;
  productCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollectionRefDto {
  id: string;
  name: string;
  slug: string;
  thumbnailUrl: string | null;
}

export const toCollectionDto = (
  collection: CollectionWithRelations,
): CollectionDto => ({
  id: collection.id,
  storeId: collection.storeId,
  name: collection.name,
  slug: collection.slug,
  description: collection.description ?? null,
  thumbnailImageId: collection.thumbnailImageId ?? null,
  thumbnailUrl: collection.thumbnailImage?.url ?? null,
  thumbnailName: collection.thumbnailImage?.name ?? null,
  productCount: collection._count.products,
  createdAt: collection.createdAt,
  updatedAt: collection.updatedAt,
});

export const toCollectionRefDto = (
  collection: CollectionRefInput,
): CollectionRefDto => ({
  id: collection.id,
  name: collection.name,
  slug: collection.slug,
  thumbnailUrl: collection.thumbnailImage?.url ?? null,
});
