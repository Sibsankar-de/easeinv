import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { ApiError } from "../../utils/apiErrorHandler";
import { StatusCodes } from "http-status-codes";
import * as inventoryService from "../../services/inventory.service";
import * as categoryService from "../../services/category.service";
import * as reviewService from "../../services/review.service";
import { uuidSchema } from "../../schemas/base.schema";
import { externalReviewQuerySchema } from "../../schemas/review.schema";
import { validateBody } from "../../utils/validate.utils";

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const storeId = req.store!.id;
  const page = parseInt((req.query.page as string) || "1");
  const limit = parseInt((req.query.limit as string) || "20");
  const query = (req.query.query as string) || "";
  const sortBy = (req.query.sortBy as string) || "createdAt";
  const sortOrder = req.query.sortOrder === "desc" ? "desc" : "asc";
  const categoryId = (req.query.categoryId as string) || undefined;

  const productList = await inventoryService.getProducts({
    storeId,
    page,
    limit,
    query,
    sortBy,
    sortOrder,
    categoryId,
  });

  return res
    .status(StatusCodes.OK)
    .json(new ApiResponse(StatusCodes.OK, productList, "Products fetched"));
});

export const getProductById = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const { productId } = req.params as { productId: string };

    const product = await inventoryService.getPopulatedProductById(productId);

    if (product.storeId !== storeId) {
      throw new ApiError(StatusCodes.NOT_FOUND, "Product not found");
    }

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, product, "Product fetched"));
  },
);

export const searchProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const query = (req.query.query as string) || "";

    const searchResults = await inventoryService.searchProducts(storeId, query);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, searchResults, "Products fetched"));
  },
);

export const getCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;

    const categories = await categoryService.getCategoriesByStore(storeId);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, categories, "Categories fetched"));
  },
);

export const getProductReviews = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const { productId } = req.params as { productId: string };
    const validProductId = validateBody(uuidSchema, productId);
    const params = validateBody(externalReviewQuerySchema, req.query);

    const reviews = await reviewService.getExternalProductReviews(
      storeId,
      validProductId,
      params,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(StatusCodes.OK, reviews, "Product reviews fetched"),
      );
  },
);
