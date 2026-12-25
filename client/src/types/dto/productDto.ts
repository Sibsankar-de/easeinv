import { CategoryDto } from "./categoryDto";
import { CollectionRefDto } from "./collectionDto";

export enum ProductStockStatus {
  AVAILABLE = "AVAILABLE",
  LOW_STOCK = "LOW_STOCK",
  OUT_OF_STOCK = "OUT_OF_STOCK",
}

export enum BarcodeType {
  GTIN = "GTIN",
  UPC = "UPC",
  EAN = "EAN",
  BARCODE = "BARCODE",
}

export type PricePerQuantityType = {
  id: number;
  price: number;
  quantity: number;
  unit: string;
  profitMargin: number;
};

export type ProductImageType = {
  id: string;
  imageId: string;
  priority: number;
  url: string;
  name: string;
};

export type UnitGroupType = {
  id: number;
  name: string;
  unit: string;
  multiplier: number;
};

export type VariantOptionType = {
  name: string;
  values: string[];
};

export type ProductVariantType = {
  id?: string;
  productId?: string;
  title: string;
  options: Record<string, string>;
  sku?: string | null;
  gtin?: string | null;
  price: number;
  stock: number;
  imageId?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
};

export type ProductSeoType = {
  title: string;
  description: string;
  keywords: string[];
};

export type ProductShippingProfileType = {
  id: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
};

export type ProductDto = {
  id: string;
  storeId: string;
  name: string;
  slug?: string | null;
  sku: string;
  gtin?: string;
  barcodeType?: BarcodeType;
  shortDescription?: string | null;
  description?: string;
  thumbnailUrl?: string | null;
  price?: number;
  categories?: CategoryDto[];
  collections?: CollectionRefDto[];
  collectionIds?: string[];
  buyingPricePerQuantity: number;
  mrp?: number | null;
  totalStock?: number;
  trackInventory?: boolean;
  alertThreshold?: number;
  emailAlert?: boolean;
  deliverToAllLocations?: boolean;
  stockStatus: ProductStockStatus;
  averageRating?: number;
  reviewCount?: number;
  stockUnit: string;
  pricePerQuantity: PricePerQuantityType[];
  unitGroups?: UnitGroupType[];
  variantOptions?: VariantOptionType[];
  variants?: ProductVariantType[];
  seo?: ProductSeoType;
  images?: ProductImageType[];
  imageIds?: string[];
  shippingProfiles?: ProductShippingProfileType[];
  shippingProfileIds?: string[];
  lastStockAmount: number;
  lastStockAddedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};
