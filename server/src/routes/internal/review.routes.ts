import { Router } from "express";
import {
  deleteStoreReview,
  getReviewFormContext,
  getStoreReviews,
  getStoreReviewSummary,
  submitReviews,
} from "../../controllers/internal/review.controller";
import { verifyAuth } from "../../middlewares/auth.middleware";
import {
  verifyEmployeeLevelAccess,
  verifyManagerLevelAccess,
} from "../../middlewares/verifyStoreAccess.middleware";

const router = Router();

router.get("/submit/context", getReviewFormContext);
router.post("/submit", submitReviews);

router.use(verifyAuth);

router.get("/:storeId/summary", verifyEmployeeLevelAccess, getStoreReviewSummary);
router.get("/:storeId", verifyEmployeeLevelAccess, getStoreReviews);
router.delete("/:storeId/:reviewId", verifyManagerLevelAccess, deleteStoreReview);

export default router;
