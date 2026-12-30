import { Router } from "express";
import { getStore } from "../../controllers/external/store.controller";
import { verifyApiKeyScope } from "../../middlewares/verifyApiKey.middleware";
import { STORE_READ_SCOPES } from "../../constants/apiKeyScopes.constant";

const router = Router();

router.get("/", verifyApiKeyScope(STORE_READ_SCOPES), getStore);

export default router;
