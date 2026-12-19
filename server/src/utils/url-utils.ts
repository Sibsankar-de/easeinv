import { StatusCodes } from "http-status-codes";
import { ApiError } from "./apiErrorHandler";

/**
 * Validates that a string is a well-formed `http://` or `https://` URL
 * and returns its normalized string form.
 */
export const validateHttpUrl = (
  rawUrl: string | undefined,
  fieldName: string = "url",
): string => {
  if (!rawUrl || !rawUrl.trim()) {
    throw new ApiError(StatusCodes.BAD_REQUEST, `${fieldName} is required`);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `${fieldName} must be a valid URL`,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      `${fieldName} must use http or https protocol`,
    );
  }

  return parsed.toString();
};
