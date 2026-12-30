import { Router } from "express";
import {
  getOrderById,
  createOrder,
  searchOrders,
  calculateOrderShipping,
  checkProductDeliverability,
  verifyCoupon,
} from "../../controllers/external/order.controller";
import {
  verifyApiKeyScope,
  verifyServerOnlyKey,
} from "../../middlewares/verifyApiKey.middleware";
import {
  ORDER_READ_SCOPES,
  SHIPPING_READ_SCOPES,
  ORDER_CREATE_SCOPES,
  COUPON_VALIDATE_SCOPES,
} from "../../constants/apiKeyScopes.constant";

const router = Router();

// Calculate shipping & check deliverability
router.post(
  "/calculate-shipping",
  verifyApiKeyScope(SHIPPING_READ_SCOPES),
  calculateOrderShipping,
);

router.post(
  "/check-deliverability",
  verifyApiKeyScope(SHIPPING_READ_SCOPES),
  checkProductDeliverability,
);

router.post(
  "/verify-coupon",
  verifyApiKeyScope(COUPON_VALIDATE_SCOPES),
  verifyCoupon,
);

// Search / list orders
router.get(
  "/",
  verifyApiKeyScope(ORDER_READ_SCOPES),
  verifyServerOnlyKey,
  searchOrders,
);

// Single order by ID
router.get(
  "/:orderId",
  verifyApiKeyScope(ORDER_READ_SCOPES),
  verifyServerOnlyKey,
  getOrderById,
);

// Create order
router.post("/", verifyApiKeyScope(ORDER_CREATE_SCOPES), createOrder);

export default router;
