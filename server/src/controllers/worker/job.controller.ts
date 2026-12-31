import { StatusCodes } from "http-status-codes";
import { uuidSchema } from "../../schemas/base.schema";
import { startJobSchema } from "../../schemas/job.schema";
import { startWebBuilderJob } from "../../services/webBuilder.service";
import { ApiResponse } from "../../utils/apiResponseHandler";
import { asyncHandler } from "../../utils/asyncHandler";
import { validateBody } from "../../utils/validate.utils";

export const startJob = asyncHandler(async (req, res) => {
  const jobId = validateBody(uuidSchema, req.params.jobId);
  const { retryCount } = validateBody(startJobSchema, req.body);
  const job = await startWebBuilderJob(jobId, retryCount);

  return res
    .status(StatusCodes.OK)
    .json(new ApiResponse(StatusCodes.OK, job, "Job started."));
});
