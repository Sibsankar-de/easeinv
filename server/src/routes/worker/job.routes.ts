import { Router } from "express";
import { startJob } from "../../controllers/worker/job.controller";

const router = Router();

router.post("/:jobId/start", startJob);

export default router;
