import { Router } from "express";
import { internalCorsMiddleware } from "../../middlewares/cors.middleware";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { verifyAdmin } from "../../middlewares/verifyAdmin.middleware";
import {
  reindexProducts,
  reindexCustomers,
} from "../../controllers/admin/adminApi.controller";

const router = Router();

router.use(internalCorsMiddleware, verifyAuth, verifyAdmin);

router.post("/es/reindex/products", reindexProducts);
router.post("/es/reindex/customers", reindexCustomers);

export default router;
