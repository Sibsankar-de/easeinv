import { Router } from "express";
import { getStore } from "../../controllers/worker/store.controller";

const router = Router();

router.get("/:storeId", getStore);

export default router;
