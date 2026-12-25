import { StatusCodes } from "http-status-codes";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { validateBody } from "../../utils/validate.utils";
import { uuidSchema } from "../../schemas/base.schema";
import {
  createStoreKeySchema,
  getStoreKeyQuerySchema,
} from "../../schemas/storeKey.schema";
import { getActiveStoreById } from "../../services/store.service";
import * as storeKeyService from "../../services/storeKey.service";

export const createStoreKey = asyncHandler(async (req, res) => {
  const storeId = validateBody(uuidSchema, req.params.storeId);
  const store = await getActiveStoreById(storeId);
  const { environment } = validateBody(createStoreKeySchema, req.body);

  const { storeKey, created } = await storeKeyService.createOrGetStoreKey(
    store.id,
    environment,
  );
  const statusCode = created ? StatusCodes.CREATED : StatusCodes.OK;
  const message = created ? "Store key created." : "Store key already exists.";

  return res
    .status(statusCode)
    .json(new ApiResponse(statusCode, storeKey, message));
});

export const getStoreKey = asyncHandler(async (req, res) => {
  const storeId = validateBody(uuidSchema, req.params.storeId);
  const store = await getActiveStoreById(storeId);
  const { environment } = validateBody(getStoreKeyQuerySchema, req.query);

  const storeKey = await storeKeyService.getStoreKey(store.id, environment);

  return res
    .status(StatusCodes.OK)
    .json(new ApiResponse(StatusCodes.OK, storeKey, "Store key fetched."));
});
