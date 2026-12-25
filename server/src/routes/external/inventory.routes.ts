import { Router } from "express";
import {
  getProducts,
  getProductBySlug,
  getProductReviews,
  searchProducts,
  getCategories,
  getCollections,
  getCollection,
} from "../../controllers/external/inventory.controller";
import { verifyApiKeyScope } from "../../middlewares/verifyApiKey.middleware";
import {
  INVENTORY_READ_SCOPES,
  CATEGORY_READ_SCOPES,
  COLLECTION_READ_SCOPES,
} from "../../constants/apiKeyScopes.constant";

const router = Router();

// Search (must precede parameterized :slug route)
router.get(
  "/products/search",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  searchProducts,
);

// Category routes
router.get(
  "/categories",
  verifyApiKeyScope(CATEGORY_READ_SCOPES),
  getCategories,
);

// Collection routes
router.get(
  "/collections",
  verifyApiKeyScope(COLLECTION_READ_SCOPES),
  getCollections,
);
router.get(
  "/collections/:identifier",
  verifyApiKeyScope(COLLECTION_READ_SCOPES),
  getCollection,
);

// Product reviews
router.get(
  "/products/:productId/reviews",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductReviews,
);

// Products by slug or UUID
router.get(
  "/products/:slug",
  verifyApiKeyScope(INVENTORY_READ_SCOPES),
  getProductBySlug,
);

// Products list
router.get("/products", verifyApiKeyScope(INVENTORY_READ_SCOPES), getProducts);

export default router;
