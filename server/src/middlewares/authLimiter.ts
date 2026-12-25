import rateLimit from "express-rate-limit";

/** Limits the authentication attempts of an IP address over 15 minutes. */
export const createAuthLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "server.auth.errors.too_many_attempts" },
  });
