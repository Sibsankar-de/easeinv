import { Router } from "express";
import {
  getWebBuilderMessages,
  getWebBuilderState,
  initWebStore,
  showWebStorePreview,
  stopWebStorePreview,
  submitWebBuilderAnswers,
  submitWebBuilderMessage,
} from "../../controllers/internal/webBuilder.controller";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { verifyManagerLevelAccess } from "../../middlewares/verifyStoreAccess.middleware";

const router = Router();

router.use(verifyAuth);

router.get("/:storeId", verifyManagerLevelAccess, getWebBuilderState);
router.get(
  "/:storeId/messages",
  verifyManagerLevelAccess,
  getWebBuilderMessages,
);
router.post("/:storeId/init", verifyManagerLevelAccess, initWebStore);
router.post(
  "/:storeId/messages",
  verifyManagerLevelAccess,
  submitWebBuilderMessage,
);
router.post(
  "/:storeId/jobs/:jobId/answers",
  verifyManagerLevelAccess,
  submitWebBuilderAnswers,
);
router.post("/:storeId/preview", verifyManagerLevelAccess, showWebStorePreview);
router.delete(
  "/:storeId/preview",
  verifyManagerLevelAccess,
  stopWebStorePreview,
);

export default router;
