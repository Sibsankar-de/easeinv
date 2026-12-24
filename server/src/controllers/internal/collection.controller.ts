import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { validateBody } from "../../utils/validate.utils";
import { uuidSchema } from "../../schemas/base.schema";
import {
  collectionListQuerySchema,
  createCollectionSchema,
  updateCollectionSchema,
} from "../../schemas/collection.schema";
import * as collectionService from "../../services/collection.service";

export const createCollection = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.params.storeId as string;
    const validatedBody = validateBody(createCollectionSchema, req.body);

    const collection = await collectionService.createCollection(
      storeId,
      validatedBody,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, collection, "Collection created"));
  },
);

export const getCollections = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.params.storeId as string;
    const params = validateBody(collectionListQuerySchema, req.query);

    const collections = await collectionService.getCollections(storeId, params);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(StatusCodes.OK, collections, "Collections fetched"),
      );
  },
);

export const getCollectionById = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, collectionId } = req.params as {
      storeId: string;
      collectionId: string;
    };

    const collection = await collectionService.getCollectionByIdOrSlug(
      storeId,
      collectionId,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, collection, "Collection fetched"));
  },
);

export const updateCollection = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, collectionId } = req.params as {
      storeId: string;
      collectionId: string;
    };
    const validCollectionId = validateBody(uuidSchema, collectionId);
    const validatedBody = validateBody(updateCollectionSchema, req.body);

    const collection = await collectionService.updateCollection(
      storeId,
      validCollectionId,
      validatedBody,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, collection, "Collection updated"));
  },
);

export const deleteCollection = asyncHandler(
  async (req: Request, res: Response) => {
    const { storeId, collectionId } = req.params as {
      storeId: string;
      collectionId: string;
    };
    const validCollectionId = validateBody(uuidSchema, collectionId);

    const result = await collectionService.deleteCollection(
      storeId,
      validCollectionId,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, result, "Collection deleted"));
  },
);
