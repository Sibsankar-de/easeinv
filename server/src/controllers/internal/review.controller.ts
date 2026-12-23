import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { uuidSchema } from "../../schemas/base.schema";
import {
  reviewQuerySchema,
  reviewTokenQuerySchema,
  submitReviewsSchema,
} from "../../schemas/review.schema";
import * as reviewService from "../../services/review.service";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { asyncHandler } from "../../utils/asyncHandler";
import { validateBody } from "../../utils/validate.utils";

export const getReviewFormContext = asyncHandler(
  async (req: Request, res: Response) => {
    const { token } = validateBody(reviewTokenQuerySchema, req.query);
    const context = await reviewService.getReviewTokenContext(token);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, context, "Review link verified"));
  },
);

export const submitReviews = asyncHandler(
  async (req: Request, res: Response) => {
    const payload = validateBody(submitReviewsSchema, req.body);
    const result = await reviewService.submitReviewsByToken(payload);

    return res
      .status(StatusCodes.CREATED)
      .json(
        new ApiResponse(
          StatusCodes.CREATED,
          result,
          "Thank you for submitting your review",
        ),
      );
  },
);

export const getStoreReviews = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId } = req.params as { storeId: string };
    const params = validateBody(reviewQuerySchema, req.query);
    const reviews = await reviewService.getStoreReviews(storeId, params);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, reviews, "Reviews fetched"));
  },
);

export const getStoreReviewSummary = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId } = req.params as { storeId: string };
    const productId = req.query.productId
      ? validateBody(uuidSchema, req.query.productId)
      : undefined;

    const summary = await reviewService.getReviewSummary(storeId, productId);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, summary, "Review summary fetched"));
  },
);

export const deleteStoreReview = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, reviewId } = req.params as {
      storeId: string;
      reviewId: string;
    };
    const validReviewId = validateBody(uuidSchema, reviewId);
    const result = await reviewService.deleteStoreReview(
      storeId,
      validReviewId,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, result, "Review deleted"));
  },
);
