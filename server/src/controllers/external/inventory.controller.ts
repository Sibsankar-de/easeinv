import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { StatusCodes } from "http-status-codes";
import * as inventoryService from "../../services/inventory.service";
import * as categoryService from "../../services/category.service";
import * as collectionService from "../../services/collection.service";
import * as reviewService from "../../services/review.service";
import { uuidSchema } from "../../schemas/base.schema";
import { collectionListQuerySchema } from "../../schemas/collection.schema";
import { externalReviewQuerySchema } from "../../schemas/review.schema";
import {
  toExternalProductDto,
  toExternalProductSummaryDto,
} from "../../dto/external.dto";
import { externalProductSortSchema } from "../../schemas/product.schema";
import { validateBody } from "../../utils/validate.utils";

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const storeId = req.store!.id;
  const page = parseInt((req.query.page as string) || "1");
  const limit = parseInt((req.query.limit as string) || "20");
  const query = (req.query.query as string) || "";
  const sortBy = validateBody(
    externalProductSortSchema,
    req.query.sortBy || undefined,
  );
  const sortOrder = req.query.sortOrder === "desc" ? "desc" : "asc";
  const categoryId = (req.query.categoryId as string) || undefined;
  const collectionId = (req.query.collectionId as string) || undefined;

  const productList = await inventoryService.getProducts({
    storeId,
    page,
    limit,
    query,
    sortBy,
    sortOrder,
    categoryId,
    collectionId,
  });

  return res.status(StatusCodes.OK).json(
    new ApiResponse(
      StatusCodes.OK,
      {
        ...productList,
        docs: productList.docs.map(toExternalProductSummaryDto),
      },
      "Products fetched",
    ),
  );
});

export const getProductBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const { slug } = req.params as { slug: string };

    const product = await inventoryService.getPopulatedProductBySlugOrId(
      slug,
      storeId,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          toExternalProductDto(product),
          "Product fetched",
        ),
      );
  },
);

export const searchProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const query = (req.query.query as string) || "";

    const searchResults = await inventoryService.searchProducts(storeId, query);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          searchResults.map(toExternalProductSummaryDto),
          "Products fetched",
        ),
      );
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

export const getCollections = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const params = validateBody(collectionListQuerySchema, req.query);

    const collections = await collectionService.getCollections(storeId, params);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(StatusCodes.OK, collections, "Collections fetched"),
      );
  },
);

export const getCollection = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const { identifier } = req.params as { identifier: string };

    const collection = await collectionService.getCollectionByIdOrSlug(
      storeId,
      identifier,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, collection, "Collection fetched"));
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
