export type CollectionRefDto = {
  id: string;
  name: string;
  slug: string;
  thumbnailUrl?: string | null;
};

export type CollectionDto = {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description?: string | null;
  thumbnailImageId?: string | null;
  thumbnailUrl?: string | null;
  thumbnailName?: string | null;
  productCount: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};
