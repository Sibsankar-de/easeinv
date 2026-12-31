import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { uuidSchema } from "../../schemas/base.schema";
import {
  initWebStoreSchema,
  submitWebBuilderAnswersSchema,
  submitWebBuilderMessageSchema,
  webBuilderMessagesQuerySchema,
} from "../../schemas/webBuilder.schema";
import * as webBuilderService from "../../services/webBuilder.service";
import * as webStorePreviewService from "../../services/webStorePreview.service";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { asyncHandler } from "../../utils/asyncHandler";
import { validateBody } from "../../utils/validate.utils";

export const getWebBuilderState = asyncHandler(
  async (req: Request, res: Response) => {
    const state = await webBuilderService.getWebBuilderState(
      req.params.storeId as string,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, state, "Online store fetched"));
  },
);

export const getWebBuilderMessages = asyncHandler(
  async (req: Request, res: Response) => {
    const { cursor } = validateBody(webBuilderMessagesQuerySchema, req.query);
    const page = await webBuilderService.getWebBuilderMessages(
      req.params.storeId as string,
      cursor,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, page, "Messages fetched"));
  },
);

export const initWebStore = asyncHandler(
  async (req: Request, res: Response) => {
    const { requirements } = validateBody(initWebStoreSchema, req.body);
    const job = await webBuilderService.initWebStore(
      req.params.storeId as string,
      requirements,
    );

    return res
      .status(StatusCodes.ACCEPTED)
      .json(new ApiResponse(StatusCodes.ACCEPTED, job, "Store setup started"));
  },
);

export const submitWebBuilderMessage = asyncHandler(
  async (req: Request, res: Response) => {
    const { message } = validateBody(submitWebBuilderMessageSchema, req.body);
    const job = await webBuilderService.submitWebBuilderMessage(
      req.params.storeId as string,
      message,
    );

    return res
      .status(StatusCodes.ACCEPTED)
      .json(new ApiResponse(StatusCodes.ACCEPTED, job, "Message submitted"));
  },
);

export const submitWebBuilderAnswers = asyncHandler(
  async (req: Request, res: Response) => {
    const jobId = validateBody(uuidSchema, req.params.jobId);
    const body = validateBody(submitWebBuilderAnswersSchema, req.body);
    const job = await webBuilderService.submitWebBuilderAnswers(
      req.params.storeId as string,
      jobId,
      body,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, job, "Answers submitted"));
  },
);

export const showWebStorePreview = asyncHandler(
  async (req: Request, res: Response) => {
    const preview = await webStorePreviewService.showWebStorePreview(
      req.params.storeId as string,
    );

    return res
      .status(StatusCodes.ACCEPTED)
      .json(new ApiResponse(StatusCodes.ACCEPTED, preview, "Preview requested"));
  },
);

export const stopWebStorePreview = asyncHandler(
  async (req: Request, res: Response) => {
    const preview = await webStorePreviewService.stopWebStorePreview(
      req.params.storeId as string,
    );

    return res
      .status(StatusCodes.OK)
      .json(new ApiResponse(StatusCodes.OK, preview, "Preview stopped"));
  },
);
