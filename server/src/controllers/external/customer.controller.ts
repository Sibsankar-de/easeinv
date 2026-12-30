import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { StatusCodes } from "http-status-codes";
import { toExternalCustomerDto } from "../../dto/external.dto";
import * as customerAuthService from "../../services/customerAuth.service";

export const authenticateCustomer = asyncHandler(
  async (req: Request, res: Response) => {
    const redirectUrl = req.query.redirect_url as string | undefined;

    const result = await customerAuthService.createCustomerAuthLink({
      store: req.store!,
      redirectUrl,
    });

    return res.redirect(result.authUrl);
  },
);

export const verifyCustomerSession = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const sessionToken =
      (req.headers["x-customer-token"] as string | undefined) ||
      (req.query.token as string | undefined);

    const result = await customerAuthService.verifyCustomerSession(
      storeId,
      sessionToken,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          { ...result, customer: toExternalCustomerDto(result.customer) },
          "Customer session is valid",
        ),
      );
  },
);

export const logoutCustomerSession = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const sessionToken =
      (req.headers["x-customer-token"] as string | undefined) ||
      (req.body?.token as string | undefined);

    await customerAuthService.revokeCustomerSession(storeId, sessionToken);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          null,
          "Customer session revoked successfully",
        ),
      );
  },
);
