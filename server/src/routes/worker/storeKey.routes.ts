import { Router } from "express";
import {
  createStoreKey,
  getStoreKey,
} from "../../controllers/worker/storeKey.controller";

const router = Router();

router.post("/:storeId", createStoreKey);
router.get("/:storeId", getStoreKey);

export default router;
