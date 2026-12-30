import { StatusCodes } from "http-status-codes";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { validateBody } from "../../utils/validate.utils";
import { uuidSchema } from "../../schemas/base.schema";
import { getActiveStoreById } from "../../services/store.service";
import { toWorkerStoreDto } from "../../dto/store.dto";

export const getStore = asyncHandler(async (req, res) => {
  const storeId = validateBody(uuidSchema, req.params.storeId);
  const store = await getActiveStoreById(storeId);

  return res
    .status(StatusCodes.OK)
    .json(
      new ApiResponse(
        StatusCodes.OK,
        toWorkerStoreDto(store),
        "Store fetched.",
      ),
    );
});
