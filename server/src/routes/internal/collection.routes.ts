import { Router } from "express";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { verifyEmployeeLevelAccess } from "../../middlewares/verifyStoreAccess.middleware";
import {
  createCollection,
  getCollections,
  getCollectionById,
  updateCollection,
  deleteCollection,
} from "../../controllers/internal/collection.controller";

const router = Router();

router.use(verifyAuth);

router
  .route("/:storeId")
  .get(verifyEmployeeLevelAccess, getCollections)
  .post(verifyEmployeeLevelAccess, createCollection);

router
  .route("/:storeId/:collectionId")
  .get(verifyEmployeeLevelAccess, getCollectionById)
  .patch(verifyEmployeeLevelAccess, updateCollection)
  .delete(verifyEmployeeLevelAccess, deleteCollection);

export default router;
