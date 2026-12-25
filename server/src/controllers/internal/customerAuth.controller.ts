import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { ApiError } from "../../utils/apiErrorHandler";
import { validateBody } from "../../utils/validate.utils";
import {
  customerAuthInitiateSchema,
  customerAuthModeSchema,
  customerAuthVerifyOtpSchema,
} from "../../schemas/customerAuth.schema";
import * as customerAuthService from "../../services/customerAuth.service";

export const getCustomerAuthContext = asyncHandler(
  async (req: Request, res: Response) => {
    const store = req.store!;
    const { ticket, redirectUrl } = req.customerAuth!;

    return res.status(StatusCodes.OK).json(
      new ApiResponse(
        StatusCodes.OK,
        {
          storeId: store.id,
          storeName: store.settings?.invoiceStoreName || store.name,
          logoUrl: store.settings?.invoiceStoreLogoUrl || store.logoUrl || "",
          redirectUrl,
          ticket,
        },
        "Customer authentication context verified",
      ),
    );
  },
);

export const initiateCustomerAuth = asyncHandler(
  async (req: Request, res: Response) => {
    const rawMode = (req.query.mode as string) || "login";
    const modeResult = customerAuthModeSchema.safeParse(rawMode);
    if (!modeResult.success) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        "Invalid mode query parameter. Must be 'login' or 'signup'.",
      );
    }

    const validatedBody = validateBody(customerAuthInitiateSchema, req.body);

    const result = await customerAuthService.initiateCustomerAuth(
      modeResult.data,
      validatedBody,
      {
        store: req.store!,
        ...req.customerAuth!,
      },
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          result,
          "Verification code sent to your email",
        ),
      );
  },
);

export const verifyCustomerOtp = asyncHandler(
  async (req: Request, res: Response) => {
    const validatedBody = validateBody(customerAuthVerifyOtpSchema, req.body);

    const result = await customerAuthService.verifyCustomerOtp(validatedBody);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(StatusCodes.OK, result, "Authentication successful"),
      );
  },
);
