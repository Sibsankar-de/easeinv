import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { StatusCodes } from "http-status-codes";
import { toExternalStoreDto } from "../../dto/store.dto";

export const getStore = asyncHandler(async (req: Request, res: Response) => {
  return res
    .status(StatusCodes.OK)
    .json(
      new ApiResponse(
        StatusCodes.OK,
        toExternalStoreDto(req.store!),
        "Store fetched",
      ),
    );
});
