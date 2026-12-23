import { Router } from "express";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerById,
  exportCustomers,
} from "../../controllers/internal/customer.controller";
import {
  getCustomerAuthContext,
  initiateCustomerAuth,
  verifyCustomerOtp,
} from "../../controllers/internal/customerAuth.controller";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { verifyCustomerAuthAccess } from "../../middlewares/customerAuth.middleware";
import {
  verifyEmployeeLevelAccess,
  verifyManagerLevelAccess,
} from "../../middlewares/verifyStoreAccess.middleware";

const router = Router();

// Public customer OTP authentication routes (authorized via storeId + API key or ticket)
router.get(
  "/authenticate/context",
  verifyCustomerAuthAccess,
  getCustomerAuthContext,
);
router.post("/authenticate", verifyCustomerAuthAccess, initiateCustomerAuth);
router.post("/authenticate/verify-otp", verifyCustomerOtp);

router.use(verifyAuth);

router.get("/:storeId", verifyEmployeeLevelAccess, getCustomers);
router.get("/:storeId/export", verifyEmployeeLevelAccess, exportCustomers);
router.post("/:storeId", verifyEmployeeLevelAccess, createCustomer);

router.get("/:storeId/:customerId", verifyEmployeeLevelAccess, getCustomerById);
router.patch(
  "/:storeId/:customerId",
  verifyEmployeeLevelAccess,
  updateCustomer,
);
router.delete(
  "/:storeId/:customerId",
  verifyManagerLevelAccess,
  deleteCustomer,
);

export default router;
