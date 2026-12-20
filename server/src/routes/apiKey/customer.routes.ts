import { Router } from "express";
import {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  authenticateCustomer,
  verifyCustomerSession,
  logoutCustomerSession,
} from "../../controllers/apiKey/customer.controller";
import {
  verifyApiKeyScope,
  verifyExternalCustomerAuthEnabled,
} from "../../middlewares/verifyApiKey.middleware";
import {
  CUSTOMER_READ_SCOPES,
  CUSTOMER_WRITE_SCOPES,
  CUSTOMER_DELETE_SCOPES,
  CUSTOMER_AUTH_SCOPES,
} from "../../constants/apiKeyScopes.constant";

const router = Router();

// Customer authentication (must be registered before /:customerId)
router.get(
  "/authenticate",
  verifyApiKeyScope(CUSTOMER_AUTH_SCOPES),
  verifyExternalCustomerAuthEnabled,
  authenticateCustomer,
);
router.get(
  "/authenticate/session",
  verifyApiKeyScope(CUSTOMER_AUTH_SCOPES),
  verifyExternalCustomerAuthEnabled,
  verifyCustomerSession,
);
router.post(
  "/authenticate/logout",
  verifyApiKeyScope(CUSTOMER_AUTH_SCOPES),
  logoutCustomerSession,
);

// Single customer by ID
router.get(
  "/:customerId",
  verifyApiKeyScope(CUSTOMER_READ_SCOPES),
  getCustomerById,
);
router.patch(
  "/:customerId",
  verifyApiKeyScope(CUSTOMER_WRITE_SCOPES),
  updateCustomer,
);
router.delete(
  "/:customerId",
  verifyApiKeyScope(CUSTOMER_DELETE_SCOPES),
  deleteCustomer,
);

// List & Create
router.get("/", verifyApiKeyScope(CUSTOMER_READ_SCOPES), getCustomers);
router.post("/", verifyApiKeyScope(CUSTOMER_WRITE_SCOPES), createCustomer);

export default router;
