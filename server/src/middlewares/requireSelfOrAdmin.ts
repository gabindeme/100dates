import { NextFunction, Request, Response } from "express";
import { userRoles } from "../utils/enums/userRoles.js";

/** Lets a user act on their own account (`:id`) only, unless they are an admin. Must run after verifyToken. */
export const requireSelfOrAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (req.userRole !== userRoles.ADMIN && req.userId.toString() !== req.params.id) {
    res.status(403).json({ error: "Access restricted" });
    return;
  }
  next();
};
