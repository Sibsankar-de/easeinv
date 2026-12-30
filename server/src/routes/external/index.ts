import { Router } from "express";
import { verifyApiKey } from "../../middlewares/verifyApiKey.middleware";
import { externalCorsMiddleware } from "../../middlewares/cors.middleware";
import storeRoutes from "./store.routes";
import inventoryRoutes from "./inventory.routes";
import customerRoutes from "./customer.routes";
import orderRoutes from "./order.routes";

const router = Router();

router.use(verifyApiKey);
router.use(externalCorsMiddleware);

router.use("/store", storeRoutes);
router.use("/inventory", inventoryRoutes);
router.use("/customers", customerRoutes);
router.use("/orders", orderRoutes);

export default router;
