import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { StatusCodes } from "http-status-codes";
import * as inventoryService from "../../services/inventory.service";
import { validateBody } from "../../utils/validate.utils";
import {
  productCreateUpdateSchema,
  productExportQuerySchema,
  rearrangeImagesSchema,
  syncProductCategoriesSchema,
  syncProductCollectionsSchema,
  syncProductImagesSchema,
} from "../../schemas/product.schema";
import { searchProductsInElasticsearch } from "../../services/elasticsearch.service";

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const { storeId } = req.params as { storeId: string };
  const page = parseInt((req.query.page as string) || "1");
  const limit = parseInt((req.query.limit as string) || "20");
  const query = (req.query.query as string) || "";
  const sortBy = (req.query.sortBy as string) || "createdAt";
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

  return res
    .status(StatusCodes.OK)
    .json(new ApiResponse(StatusCodes.OK, productList, "Products fetched"));
});

export const createProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    const storeId = req.store?.id;

    const validatedBody = validateBody(productCreateUpdateSchema, req.body);

    const product = await inventoryService.createProduct(
      userId!,
      storeId!,
      validatedBody,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, product, "Product created"));
  },
);

export const updateProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const { productId } = req.params as { productId: string };

    const validatedBody = validateBody(productCreateUpdateSchema, req.body);

    const product = await inventoryService.updateProduct(
      productId,
      validatedBody,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, product, "Product updated"));
  },
);

export const getProductById = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, productId } = req.params as {
      storeId: string;
      productId: string;
    };

    const product = await inventoryService.getPopulatedProductBySlugOrId(
      productId,
      storeId,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, product, "Product fetched"));
  },
);

export const deleteProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const { productId } = req.params as { productId: string };

    const result = await inventoryService.deleteProduct(productId);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, result, "Product deleted"));
  },
);

export const syncProductCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, productId } = req.params as {
      storeId: string;
      productId: string;
    };
    const validatedBody = validateBody(syncProductCategoriesSchema, req.body);

    const categories = await inventoryService.syncProductCategories(
      storeId,
      productId,
      validatedBody.categoryIds,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          categories,
          "Product categories updated",
        ),
      );
  },
);

export const syncProductCollections = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, productId } = req.params as {
      storeId: string;
      productId: string;
    };
    const validatedBody = validateBody(syncProductCollectionsSchema, req.body);

    const collections = await inventoryService.syncProductCollections(
      storeId,
      productId,
      validatedBody.collectionIds,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          collections,
          "Product collections updated",
        ),
      );
  },
);

export const syncProductImages = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, productId } = req.params as {
      storeId: string;
      productId: string;
    };
    const validatedBody = validateBody(syncProductImagesSchema, req.body);

    const productImages = await inventoryService.syncProductImages(
      storeId,
      productId,
      validatedBody.imageIds,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          productImages,
          "Product images updated",
        ),
      );
  },
);

export const rearrangeProductImages = asyncHandler(
  async (req: Request, res: Response) => {
    const { productId } = req.params as { productId: string };

    const validatedBody = validateBody(rearrangeImagesSchema, req.body);

    const productImages = await inventoryService.rearrangeProductImages(
      productId,
      validatedBody.imagePriorities,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          productImages,
          "Images rearranged successfully",
        ),
      );
  },
);

export const searchProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId } = req.params as { storeId: string };
    const query = (req.query.query as string) || "";

    const searchResults = await searchProductsInElasticsearch(storeId, query);

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, searchResults, "Products fetched"));
  },
);

export const exportProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId } = req.params as { storeId: string };
    const queryParams = productExportQuerySchema.parse(req.query);

    await inventoryService.exportProductsStream(storeId, queryParams, res);
  },
);
