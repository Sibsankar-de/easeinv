import { GalleryImage, Order, Product, ProductReview } from "@prisma/client";

export type ProductReviewWithRelations = ProductReview & {
  product: Pick<Product, "id" | "name" | "sku"> & {
    thumbnailImage: Pick<GalleryImage, "url"> | null;
  };
  order: Pick<Order, "id" | "orderNumber"> | null;
};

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
  createdAt: Date;
}

export interface ExternalProductReviewDto {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: Date;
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
  expiresAt: Date;
  products: {
    productId: string;
    name: string;
    sku: string;
    imageUrl: string | null;
  }[];
}

export const toProductReviewDto = (
  review: ProductReviewWithRelations,
): ProductReviewDto => ({
  id: review.id,
  productId: review.productId,
  productName: review.product.name,
  productSku: review.product.sku,
  productThumbnailUrl: review.product.thumbnailImage?.url ?? null,
  customerName: review.customerName,
  rating: review.rating,
  title: review.title ?? null,
  comment: review.comment,
  isVerifiedPurchase: review.isVerifiedPurchase,
  orderId: review.order?.id ?? null,
  orderNumber: review.order?.orderNumber ?? null,
  createdAt: review.createdAt,
});

export const toExternalProductReviewDto = (
  review: ProductReview,
): ExternalProductReviewDto => ({
  id: review.id,
  productId: review.productId,
  customerName: review.customerName,
  rating: review.rating,
  title: review.title ?? null,
  comment: review.comment,
  isVerifiedPurchase: review.isVerifiedPurchase,
  createdAt: review.createdAt,
});
