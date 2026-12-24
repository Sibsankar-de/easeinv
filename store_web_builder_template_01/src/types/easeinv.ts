export interface EaseinvApiResponse<T> {
  statuscode: number;
  data: T;
  messege: string;
  success: boolean;
}

export interface EaseinvApiErrorResponse {
  statusCode: number;
  success: false;
  message: string;
  errors: unknown[];
}

export interface EaseinvPaginatedResult<T> {
  docs: T[];
  totalDocs: number;
  limit: number;
  page: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface EaseinvCollectionRefDTO {
  id: string;
  name: string;
  slug: string;
  thumbnailUrl: string | null;
}

export interface EaseinvCollectionDTO {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnailImageId: string | null;
  thumbnailUrl: string | null;
  thumbnailName: string | null;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EaseinvPricePerQuantityDTO {
  id: number;
  price: number;
  quantity: number;
  unit: string;
  profitMargin?: number;
}

export interface EaseinvUnitGroupDTO {
  id: number;
  name: string;
  unit: string;
  multiplier: number;
}

export interface EaseinvVariantOptionDTO {
  name: string;
  values: string[];
}

export interface EaseinvProductVariantDTO {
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

export interface EaseinvProductImageDTO {
  id: string;
  priority: number;
  imageId: string;
  url: string;
  name: string;
}

export interface EaseinvProductSeoDTO {
  title: string;
  description: string;
  keywords: string[];
}

export interface EaseinvProductShippingProfileDTO {
  id: string;
  name: string;
  isDefault: boolean;
  isActive: boolean;
}

export type EaseinvStockStatus = "AVAILABLE" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface EaseinvProductSummaryDTO {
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
  pricePerQuantity: EaseinvPricePerQuantityDTO[];
  unitGroups: EaseinvUnitGroupDTO[];
  stockStatus: EaseinvStockStatus;
  averageRating: number;
  reviewCount: number;
  alertThreshold: number;
  createdAt: string;
  collections: EaseinvCollectionRefDTO[];
}

export interface EaseinvProductDetailDTO {
  id: string;
  userId: string;
  storeId: string;
  name: string;
  slug: string | null;
  sku: string;
  gtin: string | null;
  barcodeType: "GTIN" | "UPC" | "EAN" | "BARCODE";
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
  stockStatus: EaseinvStockStatus;
  averageRating: number;
  reviewCount: number;
  unitGroups: EaseinvUnitGroupDTO[];
  pricePerQuantity: EaseinvPricePerQuantityDTO[];
  variantOptions: EaseinvVariantOptionDTO[];
  variants: EaseinvProductVariantDTO[];
  seo: EaseinvProductSeoDTO;
  collections: EaseinvCollectionRefDTO[];
  images: EaseinvProductImageDTO[];
  shippingProfiles: EaseinvProductShippingProfileDTO[];
  lastStockAmount: number;
  lastStockAddedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EaseinvProductReviewDTO {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface EaseinvReviewSummaryDTO {
  averageRating: number;
  totalReviews: number;
  ratingBreakdown: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface EaseinvProductReviewsResponseDTO
  extends EaseinvPaginatedResult<EaseinvProductReviewDTO> {
  summary: EaseinvReviewSummaryDTO;
}

export interface EaseinvCustomerDTO {
  id: string;
  storeId: string;
  name: string;
  phoneNumber: string;
  email: string;
  address: string;
  totalDue: number;
  advance: number;
  paymentBehaviour: string;
  mark: string;
  source: string;
  createdAt: string;
  updatedAt: string;
  totalInvoices: number;
  dueCount: number;
}

export interface EaseinvCustomerSummaryDTO {
  id: string;
  name: string;
  phoneNumber: string;
  address: string;
  email: string;
  source: string;
  totalDue: number;
  totalInvoices: number;
  dueCount: number;
}

export interface EaseinvCustomerSessionDTO {
  customer: EaseinvCustomerDTO;
  expiresAt: string;
}

export interface EaseinvShippingAddressDTO {
  addressLine: string;
  city?: string;
  state?: string;
  pincode?: string;
  country: string;
}

export interface EaseinvDeliverabilityRequestDTO {
  productId: string;
  pincode?: string;
  city?: string;
  state?: string;
  country?: string;
  addressLine?: string;
}

export type EaseinvShippingZoneType = "PINCODE" | "CITY" | "STATE" | "COUNTRY";
export type EaseinvShippingRuleType = "FLAT" | "PRICE_BASED";

export interface EaseinvDeliverabilityResponseDTO {
  productId: string;
  available: boolean;
  deliverToAllLocations: boolean;
  matchedProfileId: string | null;
  matchedProfileName: string | null;
  matchedZoneId: string | null;
  matchedZoneName: string | null;
  matchedZoneType: EaseinvShippingZoneType | null;
}

export interface EaseinvCalculateShippingRequestDTO {
  shippingAddress: EaseinvShippingAddressDTO;
  subtotal: number;
  productId?: string;
  productIds?: string[];
}

export interface EaseinvCalculateShippingResponseDTO {
  shippingAmount: number;
  subtotal: number;
  matchedProfileId: string | null;
  matchedProfileName: string | null;
  matchedZoneId: string | null;
  matchedZoneName: string | null;
  matchedZoneType: EaseinvShippingZoneType | null;
  matchedRuleId: string | null;
  matchedRuleType: EaseinvShippingRuleType | null;
}

export type EaseinvOrderStatus =
  | "PENDING"
  | "PROCESSING"
  | "DISPATCHED"
  | "COMPLETED"
  | "REJECTED";

export interface EaseinvOrderBillItemRequestDTO {
  productId: string;
  netQuantity: number;
  stockUnit?: string;
  pricePerQuantity?: EaseinvPricePerQuantityDTO;
  variantId?: string;
}

export interface EaseinvVerifyCouponRequestDTO {
  couponCode: string;
  customerId?: string;
  items: EaseinvOrderBillItemRequestDTO[];
}

export interface EaseinvCouponPreviewDTO {
  id: string;
  code: string;
  name: string;
  description: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  maxDiscount: number | null;
  minOrderValue: number | null;
  useAllCategories: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

export interface EaseinvVerifyCouponResponseDTO {
  valid: true;
  coupon: EaseinvCouponPreviewDTO;
  subtotal: number;
  applicableSubtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  applicableProductIds: string[];
}

export interface EaseinvCreateOrderRequestDTO {
  customerId: string;
  shippingAddress: EaseinvShippingAddressDTO;
  invoiceData: {
    invoiceNumber?: string;
    issueDate?: string;
    paidAmount?: number;
    discountPercent?: number;
    taxRate?: number;
    note?: string;
    billItems: EaseinvOrderBillItemRequestDTO[];
  };
  couponCode?: string | null;
  note?: string;
  extraData?: Record<string, unknown>;
}

export interface EaseinvOrderAddressDTO {
  id: string;
  orderId: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  createdAt: string;
  updatedAt: string;
}

export interface EaseinvOrderCouponSummaryDTO {
  id: string;
  code: string;
  name: string;
  discountType: string;
  discountValue: number;
}

export interface EaseinvOrderEventLogDTO {
  status: EaseinvOrderStatus;
  timestamp: string;
  note?: string;
}

export interface EaseinvOrderSummaryDTO {
  id: string;
  storeId: string;
  orderNumber: string;
  customerId: string;
  customer?: EaseinvCustomerSummaryDTO;
  invoiceId: string;
  status: EaseinvOrderStatus;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  orderDate: string;
  extraData: Record<string, unknown>;
  eventLogs: EaseinvOrderEventLogDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface EaseinvOrderResponseDTO extends EaseinvOrderSummaryDTO {
  couponId?: string | null;
  coupon?: EaseinvOrderCouponSummaryDTO | null;
  address?: EaseinvOrderAddressDTO | null;
  invoice?: {
    id: string;
    storeId: string;
    customerId?: string;
    purpose: string;
    invoiceNumber: string;
    issueDate: string;
    subTotal: number;
    total: number;
    discountAmount?: number;
    discountPercent?: number;
    taxAmount?: number;
    taxRate?: number;
    dueAmount: number;
    paidAmount: number;
    status: string;
    paymentStatus: string;
    billItems: {
      id: string;
      productName: string;
      variantId?: string | null;
      variantTitle?: string | null;
      variantOptions?: Record<string, string> | null;
      netQuantity: number;
      totalPrice: number;
      stockUnit: string;
      product?: {
        id: string;
        name: string;
        sku: string;
        stockUnit?: string;
      };
    }[];
  };
}
