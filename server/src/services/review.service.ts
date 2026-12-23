import { Prisma } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import { env } from "../configs/env";
import { clientPages } from "../constants/client.constant";
import {
  ProductReviewWithRelations,
  ReviewSummaryDto,
  ReviewTokenContextDto,
  toExternalProductReviewDto,
  toProductReviewDto,
} from "../dto/review.dto";
import { prisma } from "../lib/prisma";
import {
  ExternalReviewQueryDto,
  ReviewQueryDto,
  SubmitReviewsDto,
} from "../schemas/review.schema";
import { ApiError } from "../utils/apiErrorHandler";
import { addDays } from "../utils/date-utils";
import { hashStringSha } from "../utils/hash-utils";
import { paginate } from "../utils/paginate";
import { generateSecureToken } from "../utils/token-generator";
import {
  prismaTransaction,
  TransactionClient,
} from "../utils/transactionHandler";
import { assertStoreActive } from "./store.service";
import * as transactionalNotification from "./transactionalNotification.service";

const roundRating = (value: number): number => Math.round(value * 100) / 100;

function assertUsableReviewToken<
  T extends {
    usedAt: Date | null;
    expiresAt: Date;
    store: { status: Parameters<typeof assertStoreActive>[0]["status"] };
  },
>(tokenRecord: T | null): asserts tokenRecord is T {
  if (!tokenRecord) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Invalid review link.");
  }

  assertStoreActive(tokenRecord.store);

  if (tokenRecord.usedAt) {
    throw new ApiError(
      StatusCodes.GONE,
      "This review link has already been used.",
    );
  }

  if (tokenRecord.expiresAt <= new Date()) {
    throw new ApiError(StatusCodes.GONE, "This review link has expired.");
  }
}

export const recalculateProductRating = async (
  productId: string,
  tx: TransactionClient = prisma,
): Promise<void> => {
  const aggregation = await tx.productReview.aggregate({
    where: { productId },
    _avg: { rating: true },
    _count: { _all: true },
  });

  const reviewCount = aggregation._count._all;
  const averageRating =
    reviewCount > 0 && aggregation._avg.rating !== null
      ? roundRating(aggregation._avg.rating)
      : 0;

  await tx.product.update({
    where: { id: productId },
    data: { averageRating, reviewCount },
  });
};

export const createReviewTokenForOrder = async (
  params: {
    storeId: string;
    orderId: string;
    customerId: string;
  },
  tx: TransactionClient = prisma,
): Promise<string> => {
  const rawToken = generateSecureToken(256);

  await tx.reviewToken.create({
    data: {
      token: hashStringSha(rawToken),
      storeId: params.storeId,
      orderId: params.orderId,
      customerId: params.customerId,
      expiresAt: addDays(new Date(), env.REVIEW_TOKEN_EXPIRY_DAYS),
    },
  });

  return clientPages.constructReviewPageUrl(rawToken);
};

export const getReviewTokenContext = async (
  rawToken: string,
): Promise<ReviewTokenContextDto> => {
  const tokenRecord = await prisma.reviewToken.findUnique({
    where: { token: hashStringSha(rawToken) },
    select: {
      storeId: true,
      expiresAt: true,
      usedAt: true,
      store: {
        select: {
          name: true,
          status: true,
        },
      },
      customer: { select: { name: true } },
      order: {
        select: {
          orderNumber: true,
          invoice: {
            select: {
              billItems: {
                orderBy: { sortOrder: "asc" },
                select: {
                  product: {
                    select: {
                      id: true,
                      name: true,
                      sku: true,
                      thumbnailImage: { select: { url: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  assertUsableReviewToken(tokenRecord);

  const seen = new Set<string>();
  const products: ReviewTokenContextDto["products"] = [];

  for (const item of tokenRecord.order.invoice.billItems) {
    if (!item.product || seen.has(item.product.id)) continue;
    seen.add(item.product.id);
    products.push({
      productId: item.product.id,
      name: item.product.name,
      sku: item.product.sku,
      imageUrl: item.product.thumbnailImage?.url ?? null,
    });
  }

  if (products.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      "No products are available to review for this order.",
    );
  }

  return {
    storeId: tokenRecord.storeId,
    storeName: tokenRecord.store.name,
    orderNumber: tokenRecord.order.orderNumber,
    customerName: tokenRecord.customer.name,
    expiresAt: tokenRecord.expiresAt,
    products,
  };
};

export const submitReviewsByToken = async (payload: SubmitReviewsDto) => {
  const result = await prismaTransaction(async (tx) => {
    const tokenRecord = await tx.reviewToken.findUnique({
      where: { token: hashStringSha(payload.token) },
      select: {
        id: true,
        storeId: true,
        orderId: true,
        customerId: true,
        usedAt: true,
        expiresAt: true,
        store: { select: { status: true, ownerId: true, name: true } },
        customer: { select: { name: true } },
        order: {
          select: {
            orderNumber: true,
            invoice: {
              select: {
                billItems: { select: { productId: true } },
              },
            },
          },
        },
      },
    });

    assertUsableReviewToken(tokenRecord);

    const allowedProductIds = new Set(
      tokenRecord.order.invoice.billItems.flatMap((item) =>
        item.productId ? [item.productId] : [],
      ),
    );

    if (
      payload.reviews.some((item) => !allowedProductIds.has(item.productId))
    ) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "One or more products do not belong to this order.",
      );
    }

    const now = new Date();
    // Conditional update prevents concurrent submissions from reusing the same token.
    const consumed = await tx.reviewToken.updateMany({
      where: {
        id: tokenRecord.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) {
      throw new ApiError(
        StatusCodes.GONE,
        "This review link has already been used or expired.",
      );
    }

    const reviewRows = payload.reviews.map((item) => ({
      storeId: tokenRecord.storeId,
      productId: item.productId,
      customerId: tokenRecord.customerId,
      orderId: tokenRecord.orderId,
      customerName: tokenRecord.customer.name,
      rating: item.rating,
      title: item.title || null,
      comment: item.comment,
      isVerifiedPurchase: true,
    }));

    await tx.productReview.createMany({ data: reviewRows });
    await Promise.all(
      reviewRows.map((row) => recalculateProductRating(row.productId, tx)),
    );

    return {
      submittedCount: reviewRows.length,
      notification: {
        ownerUserId: tokenRecord.store.ownerId,
        storeId: tokenRecord.storeId,
        storeName: tokenRecord.store.name,
        orderId: tokenRecord.orderId,
        orderNumber: tokenRecord.order.orderNumber,
        customerName: tokenRecord.customer.name,
        reviewCount: reviewRows.length,
      },
    };
  });

  void transactionalNotification.notifyReviewSubmitted(result.notification);

  return { submittedCount: result.submittedCount };
};

export const getReviewSummary = async (
  storeId: string,
  productId?: string,
): Promise<ReviewSummaryDto> => {
  const where: Prisma.ProductReviewWhereInput = {
    storeId,
    ...(productId ? { productId } : {}),
  };

  const [aggregation, grouped] = await Promise.all([
    prisma.productReview.aggregate({
      where,
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.productReview.groupBy({
      by: ["rating"],
      where,
      _count: { _all: true },
    }),
  ]);

  const ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  for (const row of grouped) {
    if (row.rating >= 1 && row.rating <= 5) {
      ratingBreakdown[row.rating as 1 | 2 | 3 | 4 | 5] = row._count._all;
    }
  }

  const totalReviews = aggregation._count._all;
  const averageRating =
    totalReviews > 0 && aggregation._avg.rating !== null
      ? roundRating(aggregation._avg.rating)
      : 0;

  return {
    averageRating,
    totalReviews,
    ratingBreakdown,
  };
};

export const getStoreReviews = async (
  storeId: string,
  params: ReviewQueryDto,
) => {
  const { page, limit, rating, productId, query, sortBy, sortOrder } = params;

  const where: Prisma.ProductReviewWhereInput = { storeId };

  if (rating !== undefined) {
    where.rating = rating;
  }

  if (productId) {
    where.productId = productId;
  }

  if (query) {
    const term = decodeURIComponent(query);
    where.OR = [
      { customerName: { contains: term, mode: "insensitive" } },
      { title: { contains: term, mode: "insensitive" } },
      { comment: { contains: term, mode: "insensitive" } },
      { product: { name: { contains: term, mode: "insensitive" } } },
    ];
  }

  const result = await paginate(
    prisma.productReview,
    where,
    { [sortBy]: sortOrder },
    { page, limit },
    {
      product: {
        select: {
          id: true,
          name: true,
          sku: true,
          thumbnailImage: { select: { url: true } },
        },
      },
      order: {
        select: {
          id: true,
          orderNumber: true,
        },
      },
    },
  );

  return {
    ...result,
    docs: (result.docs as unknown as ProductReviewWithRelations[]).map(
      toProductReviewDto,
    ),
  };
};

export const deleteStoreReview = async (storeId: string, reviewId: string) =>
  prismaTransaction(async (tx) => {
    const review = await tx.productReview.findFirst({
      where: { id: reviewId, storeId },
      select: { id: true, productId: true },
    });

    if (!review) {
      throw new ApiError(StatusCodes.NOT_FOUND, "Review not found");
    }

    await tx.productReview.delete({ where: { id: review.id } });
    await recalculateProductRating(review.productId, tx);

    return { deletedId: review.id };
  });

export const getExternalProductReviews = async (
  storeId: string,
  productId: string,
  params: ExternalReviewQueryDto,
) => {
  const product = await prisma.product.findFirst({
    where: { id: productId, storeId },
    select: { id: true },
  });

  if (!product) {
    throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
  }

  const { page, limit, rating, sortBy, sortOrder } = params;
  const where: Prisma.ProductReviewWhereInput = {
    storeId,
    productId,
    ...(rating !== undefined ? { rating } : {}),
  };

  const [paginated, summary] = await Promise.all([
    paginate(
      prisma.productReview,
      where,
      { [sortBy]: sortOrder },
      { page, limit },
    ),
    getReviewSummary(storeId, productId),
  ]);

  return {
    summary,
    ...paginated,
    docs: paginated.docs.map(toExternalProductReviewDto),
  };
};
