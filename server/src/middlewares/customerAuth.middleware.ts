import { NextFunction, Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { ApiError } from "../utils/apiErrorHandler";
import { getActiveStoreById } from "../services/store.service";
import { getCustomerAuthTicket } from "../services/customerAuth.service";
import { assertExternalCustomerAuthEnabled } from "./verifyApiKey.middleware";

/**
 * Validates the customer auth Redis ticket, loads the store from the ticket's
 * `storeId`, ensures the store is active with external customer auth enabled,
 * and attaches `req.store` and `req.customerAuth`.
 */
export const verifyCustomerAuthAccess = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const ticket =
      (req.query.ticket as string | undefined) ||
      (req.body?.ticket as string | undefined);

    if (!ticket) {
      throw new ApiError(
        StatusCodes.UNAUTHORIZED,
        "Authentication ticket is required",
      );
    }

    const ticketData = await getCustomerAuthTicket(ticket);
    const store = await getActiveStoreById(ticketData.storeId);
    assertExternalCustomerAuthEnabled(store);

    req.store = store;
    req.customerAuth = { ticket, redirectUrl: ticketData.redirectUrl };
    next();
  } catch (error) {
    next(error);
  }
};
