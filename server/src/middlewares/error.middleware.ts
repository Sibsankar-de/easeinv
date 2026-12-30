import { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/apiErrorHandler";
import { env } from "../configs/env";
import { Prisma } from "@prisma/client";
import { createModuleLogger } from "../utils/logger";

const log = createModuleLogger(import.meta.url);

export const errorMiddleware = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let error = err;

  // log the error for debugging
  log.debug("[API_ERROR]: " + error);

  if (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    error instanceof Prisma.PrismaClientRustPanicError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientValidationError
  ) {
    error = new ApiError(500, "Internal Server Error", [], error.stack);
  }

  if (!(error instanceof ApiError)) {
    // Unexpected errors can carry internal details such as hosts and ports.
    const isClientError =
      error.statusCode < 500 || error.name === "MulterError";
    error = new ApiError(
      error.statusCode || 500,
      isClientError ? error.message : "Internal Server Error",
      isClientError ? err.errors || [] : [],
      err.stack,
    );
  }

  const response = {
    statusCode: error.statusCode,
    success: false,
    message: error.message,
    errors: error.errors,
    ...(env.NODE_ENV === "development" ? { stack: error.stack } : {}),
  };

  return res.status(error.statusCode).json(response);
};
