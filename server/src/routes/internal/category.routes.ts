import { Router } from "express";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { verifyEmployeeLevelAccess } from "../../middlewares/verifyStoreAccess.middleware";
import {
  createCategory,
  getCategories,
  getCategoriesByStore,
  updateCategory,
  deleteCategory,
} from "../../controllers/internal/category.controller";

const router = Router();

router.use(verifyAuth);

router
  .route("/:storeId")
  .get(verifyEmployeeLevelAccess, getCategories)
  .post(verifyEmployeeLevelAccess, createCategory);

router
  .route("/:storeId/list")
  .get(verifyEmployeeLevelAccess, getCategoriesByStore);

router
  .route("/:storeId/:categoryId")
  .patch(verifyEmployeeLevelAccess, updateCategory)
  .delete(verifyEmployeeLevelAccess, deleteCategory);

export default router;
