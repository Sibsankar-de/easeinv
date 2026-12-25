import { Router } from "express";
import {
  createUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  updateUser,
  updatePassword,
  updateAvatar,
  checkAuth,
  verifyUserEmail,
  requestPasswordReset,
  validateAndResetPassword,
  resendEmailVerification,
} from "../../controllers/internal/user.controller";
import { verifyAuth } from "../../middlewares/auth.middleware";
import { upload } from "../../middlewares/multer.middleware";

const router = Router();

router.route("/register").post(createUser);
router.route("/verify-email").post(verifyUserEmail);
router.route("/forgot-password").post(requestPasswordReset);
router.route("/reset-password").post(validateAndResetPassword);
router.route("/login").post(loginUser);
router.route("/logout").post(verifyAuth, logoutUser);
router.route("/current-user").get(verifyAuth, getCurrentUser);
router.route("/update-user").patch(verifyAuth, updateUser);
router.route("/update-password").patch(verifyAuth, updatePassword);
router
  .route("/update-avatar")
  .patch(verifyAuth, upload.single("avatar"), updateAvatar);
router.route("/check-auth").get(verifyAuth, checkAuth);
router.route("/resend-verification").post(verifyAuth, resendEmailVerification);

export default router;
