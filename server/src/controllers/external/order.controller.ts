import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { StatusCodes } from "http-status-codes";
import * as orderService from "../../services/order.service";
import * as shippingService from "../../services/shipping.service";
import {
  toExternalOrderDto,
  toExternalOrderSummaryDto,
} from "../../dto/external.dto";
import { validateBody } from "../../utils/validate.utils";
import {
  orderCreateSchema,
  orderQuerySchema,
  verifyCouponSchema,
} from "../../schemas/order.schema";
import {
  calculateShippingSchema,
  checkDeliverabilitySchema,
} from "../../schemas/shipping.schema";

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const storeId = req.store!.id;

  const validatedBody = validateBody(orderCreateSchema, req.body);

  const newOrder = await orderService.createOrder(
    userId,
    storeId,
    validatedBody,
  );

  return res
    .status(StatusCodes.CREATED)
    .json(
      new ApiResponse(
        StatusCodes.CREATED,
        toExternalOrderDto(newOrder),
        "Order created successfully.",
      ),
    );
});

export const getOrderById = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const { orderId } = req.params as { orderId: string };

    const order = await orderService.getOrderById(storeId, orderId);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          toExternalOrderDto(order),
          "Order fetched successfully.",
        ),
      );
  },
);

export const searchOrders = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const queryParams = validateBody(orderQuerySchema, req.query);

    const result = await orderService.searchOrders({
      ...queryParams,
      storeId,
    });

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          { ...result, docs: result.docs.map(toExternalOrderSummaryDto) },
          "Orders fetched successfully.",
        ),
      );
  },
);

export const calculateOrderShipping = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const validatedBody = validateBody(calculateShippingSchema, req.body);

    const productIds =
      validatedBody.productIds ??
      (validatedBody.productId ? [validatedBody.productId] : undefined);

    const calculation = await shippingService.calculateShippingCharge(
      storeId,
      validatedBody.shippingAddress,
      validatedBody.subtotal,
      undefined,
      productIds,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          calculation,
          "Shipping charge calculated successfully.",
        ),
      );
  },
);

export const checkProductDeliverability = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const validatedBody = validateBody(checkDeliverabilitySchema, req.body);

    const deliverability = await shippingService.checkProductDeliverability(
      storeId,
      validatedBody,
    );

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(
          StatusCodes.OK,
          deliverability,
          "Product deliverability checked successfully.",
        ),
      );
  },
);

export const verifyCoupon = asyncHandler(
  async (req: Request, res: Response) => {
    const storeId = req.store!.id;
    const validatedBody = validateBody(verifyCouponSchema, req.body);

    const result = await orderService.verifyOrderCoupon(storeId, validatedBody);

    return res
      .status(StatusCodes.OK)
      .json(
        new ApiResponse(StatusCodes.OK, result, "Coupon applied successfully."),
      );
  },
);
