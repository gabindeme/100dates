import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { HttpError } from "../utils/httpError.js";

const MULTER_MESSAGES: Record<string, string> = {
  LIMIT_FILE_SIZE: "server.upload.errors.limit",
  LIMIT_FILE_COUNT: "server.upload.errors.max_images",
  LIMIT_UNEXPECTED_FILE: "server.upload.errors.max_images",
};

/**
 * Answers in JSON to every error thrown by a middleware or a controller.
 * Express recognises error handlers by their four parameters, so `_next` must stay.
 */
export const errorHandler = (err: any, req: Request, res: Response, _next: NextFunction): void => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: MULTER_MESSAGES[err.code] ?? "server.upload.errors.invalid_file_type" });
    return;
  }

  // Errors raised by Express itself, such as malformed JSON
  if (err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: "server.global.errors.invalid_fields" });
    return;
  }

  console.error(`${req.method} ${req.path} failed:`, err);
  res.status(500).json({ error: "server.global.errors.internal" });
};

/** Sends the error of a controller: HttpError keeps its status, anything else is a 500. */
export const sendError = (res: Response, err: any): void => {
  res.status(err instanceof HttpError ? err.status : 500).json({ error: err.message });
};
