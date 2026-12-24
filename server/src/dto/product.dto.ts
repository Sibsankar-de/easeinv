import {
  BarcodeType,
  Product,
  ProductVariant,
  Category,
  GalleryImage,
  ProductImage,
  ProductCategory,
  ProductStockStatus,
  ShippingProfile,
  ShippingProduct,
} from "@prisma/client";
import {
  PricePerQuantityDto,
  ProductSeoDto,
  UnitGroupDto,
  VariantOptionDto,
} from "../schemas/product.schema";
import {
  productExtraDataConverter,
  productSeoConverter,
  variantOptionsConverter,
} from "../converters/product.converter";

import { CategoryDto, toCategoryDto } from "./category.dto";
import {
  CollectionRefDto,
  CollectionRefInput,
  collectionRefSelect,
  toCollectionRefDto,
} from "./collection.dto";
import { calculatePrice } from "../utils/price-calculator";

export interface ProductImageDto {
  id: string;
  priority: number;
  imageId: string;
  url: string;
  name: string;
}

export interface ProductImageWithImage {
  id: string;
  priority: number;
  imageId: string;
  image: Pick<GalleryImage, "url" | "name">;
}

export const toProductImageDto = (
  img: ProductImageWithImage,
): ProductImageDto => ({
  id: img.id,
  priority: img.priority,
  imageId: img.imageId,
  url: img.image.url,
  name: img.image.name,
});

export interface ProductVariantResponseDto {
  id: string;
  productId: string;
  title: string;
  options: Record<string, string>;
  sku: string | null;
  gtin: string | null;
  price: number;
  stock: number;
  imageId: string | null;
  imageUrl: string | null;
  sortOrder: number;
}

export interface ProductShippingProfileDto {
  id: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface ProductResponseDto {
  id: string;
  userId: string;
  storeId: string;
  name: string;
  slug: string | null;
  sku: string;
  gtin: string | null;
  barcodeType: BarcodeType;
  shortDescription: string | null;
  description: string | null;
  thumbnailImageId: string | null;
  buyingPricePerQuantity: number;
  mrp: number | null;
  totalStock: number;
  trackInventory: boolean;
  alertThreshold: number;
  emailAlert: boolean;
  deliverToAllLocations: boolean;
  stockUnit: string;
  stockStatus: ProductStockStatus;
  averageRating: number;
  reviewCount: number;
  unitGroups: UnitGroupDto[];
  pricePerQuantity: PricePerQuantityDto[];
  variantOptions: VariantOptionDto[];
  variants: ProductVariantResponseDto[];
  seo: ProductSeoDto;
  categories: CategoryDto[];
  collections: CollectionRefDto[];
  images: ProductImageDto[];
  shippingProfiles: ProductShippingProfileDto[];
  lastStockAmount: number;
  lastStockAddedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const productSummaryInclude = {
  categories: {
    include: { category: true },
  },
  collections: {
    select: {
      collection: {
        select: collectionRefSelect,
      },
    },
  },
  thumbnailImage: {
    select: { url: true },
  },
} as const;

export interface ProductSummaryResponseDto {
  id: string;
  name: string;
  slug: string | null;
  sku: string;
  shortDescription: string | null;
  thumbnailUrl: string | null;
  price: number;
  buyingPricePerQuantity: number;
  mrp: number | null;
  totalStock: number;
  stockUnit: string;
  pricePerQuantity: PricePerQuantityDto[];
  unitGroups: UnitGroupDto[];
  stockStatus: ProductStockStatus;
  averageRating: number;
  reviewCount: number;
  alertThreshold: number;
  createdAt: Date;
  categories: CategoryDto[];
  collections: CollectionRefDto[];
}

export const toProductDto = (
  product: Product,
  categories: Category[],
  images: (ProductImage & { image: GalleryImage })[],
  variants: (ProductVariant & { image?: GalleryImage | null })[] = [],
  shippingProfiles: (ShippingProduct & {
    shippingProfile: ShippingProfile;
  })[] = [],
  collections: CollectionRefInput[] = [],
): ProductResponseDto => {
  const extraData = productExtraDataConverter(product.extraData);
  return {
    id: product.id,
    userId: product.userId,
    storeId: product.storeId,
    name: product.name,
    slug: product.slug ?? null,
    sku: product.sku,
    gtin: product.gtin,
    barcodeType: product.barcodeType,
    shortDescription: product.shortDescription ?? null,
    description: product.description,
    thumbnailImageId: product.thumbnailImageId,
    buyingPricePerQuantity: product.buyingPricePerQuantity,
    mrp: product.mrp,
    totalStock: product.totalStock,
    trackInventory: product.trackInventory,
    alertThreshold: product.alertThreshold,
    emailAlert: product.emailAlert,
    deliverToAllLocations: product.deliverToAllLocations,
    stockStatus: product.stockStatus,
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    stockUnit: product.stockUnit,
    unitGroups: (product.unitGroups as UnitGroupDto[]) ?? [],
    pricePerQuantity: (product.pricePerQuantity as PricePerQuantityDto[]) ?? [],
    variantOptions: variantOptionsConverter(product.variantOptions),
    seo: productSeoConverter(product.seo),
    variants: variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      title: v.title,
      options: (v.options as Record<string, string>) ?? {},
      sku: v.sku ?? null,
      gtin: v.gtin ?? null,
      price: v.price,
      stock: v.stock,
      imageId: v.imageId ?? null,
      imageUrl: v.image?.url ?? null,
      sortOrder: v.sortOrder,
    })),
    categories: categories.map(toCategoryDto),
    collections: collections.map(toCollectionRefDto),
    images: images.map(toProductImageDto),
    shippingProfiles: shippingProfiles.map((sp) => ({
      id: sp.shippingProfile.id,
      name: sp.shippingProfile.name,
      isDefault: sp.shippingProfile.isDefault,
      isActive: sp.shippingProfile.isActive,
    })),
    lastStockAmount: extraData.lastStockAmount,
    lastStockAddedAt: extraData.lastStockAddedAt,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};

type ProductSummaryInput = Product & {
  categories?: (ProductCategory & { category: Category })[];
  collections?: { collection: CollectionRefInput }[];
  thumbnailImage?: Pick<GalleryImage, "url"> | null;
};

export const toProductSummaryDto = (
  product: ProductSummaryInput,
): ProductSummaryResponseDto => {
  const pricePerQuantity =
    (product.pricePerQuantity as PricePerQuantityDto[]) ?? [];
  const unitGroups = (product.unitGroups as UnitGroupDto[]) ?? [];

  return {
    id: product.id,
    name: product.name,
    slug: product.slug ?? null,
    sku: product.sku,
    shortDescription: product.shortDescription ?? null,
    thumbnailUrl: product.thumbnailImage?.url ?? null,
    price: calculatePrice(1, pricePerQuantity, {
      baseUnit: product.stockUnit,
      selectedUnit: product.stockUnit,
      unitGroups,
    }).price,
    buyingPricePerQuantity: product.buyingPricePerQuantity,
    mrp: product.mrp,
    totalStock: product.totalStock,
    stockUnit: product.stockUnit,
    pricePerQuantity,
    unitGroups,
    stockStatus: product.stockStatus,
    averageRating: product.averageRating,
    reviewCount: product.reviewCount,
    alertThreshold: product.alertThreshold,
    createdAt: product.createdAt,
    categories: product.categories
      ? product.categories.map((pc) => toCategoryDto(pc.category))
      : [],
    collections: product.collections
      ? product.collections.map((pc) => toCollectionRefDto(pc.collection))
      : [],
  };
};

export const toProductSummaryListDto = (
  products: ProductSummaryInput[],
): ProductSummaryResponseDto[] => {
  return products.map(toProductSummaryDto);
};

export const toPaginatedProductsDto = (paginatedResult: {
  docs: ProductSummaryInput[];
  totalDocs: number;
  limit: number;
  totalPages: number;
  page: number;
  pagingCounter: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  prevPage: number | null;
  nextPage: number | null;
}) => {
  return {
    ...paginatedResult,
    docs: toProductSummaryListDto(paginatedResult.docs),
  };
};
