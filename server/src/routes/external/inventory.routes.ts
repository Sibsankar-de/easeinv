import { Router } from "express";
import {
  getProducts,
  getProductById,
  getProductReviews,
  searchProducts,
  getCategories,
} from "../../controllers/external/inventory.controller";
import { verifyApiKeyScope } from "../../middlewares/verifyApiKey.middleware";
import {
  INVENTORY_READ_SCOPES,
  CATEGORY_READ_SCOPES,
} from "../../constants/apiKeyScopes.constant";

const router = Router();

// Search (must precede parameterized :productId routes)
router.get(
  "/products/search",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  searchProducts,
);
router.get("/search", verifyApiKeyScope(INVENTORY_READ_SCOPES), searchProducts);

// Category routes
router.get(
  "/categories",
  verifyApiKeyScope(CATEGORY_READ_SCOPES),
  getCategories,
);

// Product reviews
router.get(
  "/products/:productId/reviews",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductReviews,
);
router.get(
  "/:productId/reviews",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductReviews,
);

// Products by ID
router.get(
  "/products/:productId",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductById,
);
router.get(
  "/:productId",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductById,
);

// Products list
router.get("/products", verifyApiKeyScope(INVENTORY_READ_SCOPES), getProducts);
router.get("/", verifyApiKeyScope(INVENTORY_READ_SCOPES), getProducts);

export default router;
