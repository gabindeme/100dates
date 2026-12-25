import { Request } from "express";
import { z } from "zod";
import { HttpError } from "../utils/httpError.js";

const isMissing = (body: unknown, issue: z.core.$ZodIssue): boolean => {
  const value = issue.path.reduce<any>((current, key) => current?.[key], body);
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
};

/**
 * Validates the request body and returns only the fields known by the schema.
 * @param missingStatus - HTTP status sent when a required field is absent or empty.
 * @throws HttpError when the body is invalid.
 */
export const parseBody = <T extends z.ZodType>(schema: T, req: Request, missingStatus = 400): z.output<T> => {
  const body = req.body ?? {};
  const result = schema.safeParse(body);
  if (result.success) return result.data;

  if (result.error.issues.some((issue) => isMissing(body, issue))) {
    throw new HttpError(missingStatus, "server.global.errors.missing_fields");
  }
  throw new HttpError(400, "server.global.errors.invalid_fields");
};
