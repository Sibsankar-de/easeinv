import { Router } from "express";
import { verifyAuthToken } from "../../middlewares/auth.middleware";
import { verifyWorker } from "../../middlewares/verifyWorker.middleware";
import storeKeyRoutes from "./storeKey.routes";

const router = Router();

router.use(verifyAuthToken, verifyWorker);

router.use("/store-keys", storeKeyRoutes);

export default router;
