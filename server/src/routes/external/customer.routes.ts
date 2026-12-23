import { Router } from "express";
import {
  authenticateCustomer,
  verifyCustomerSession,
  logoutCustomerSession,
} from "../../controllers/external/customer.controller";
import {
  verifyApiKeyScope,
  verifyExternalCustomerAuthEnabled,
} from "../../middlewares/verifyApiKey.middleware";
import { CUSTOMER_AUTH_SCOPES } from "../../constants/apiKeyScopes.constant";

const router = Router();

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

export default router;
