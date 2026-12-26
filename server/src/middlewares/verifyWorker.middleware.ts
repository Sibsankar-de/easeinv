import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/apiErrorHandler";
import { StatusCodes } from "http-status-codes";
import { UserRole } from "@prisma/client";

const worker_roles: UserRole[] = [UserRole.WORKER, UserRole.ADMIN];

export const verifyWorker = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  if (!req.user || !worker_roles.includes(req.user.role)) {
    return next(new ApiError(StatusCodes.FORBIDDEN, "Worker access required"));
  }
  next();
};
