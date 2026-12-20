export interface ProductReviewDto {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  productThumbnailUrl: string | null;
  customerName: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  orderId: string | null;
  orderNumber: string | null;
  createdAt: string;
}

export interface ReviewSummaryDto {
  averageRating: number;
  totalReviews: number;
  ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ReviewTokenContextDto {
  storeId: string;
  storeName: string;
  orderNumber: string;
  customerName: string;
  expiresAt: string;
  products: {
    productId: string;
    name: string;
    sku: string;
    imageUrl: string | null;
  }[];
}

export interface SubmitReviewItemPayload {
  productId: string;
  rating: number;
  title?: string;
  comment: string;
}
