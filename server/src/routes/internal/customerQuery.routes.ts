import { Router } from "express";
import { submitCustomerQuery } from "../../controllers/internal/customerQuery.controller";

const router = Router();

router.route("/").post(submitCustomerQuery);

export default router;
