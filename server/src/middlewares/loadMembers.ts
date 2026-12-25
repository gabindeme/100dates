import { NextFunction, Request, Response } from "express";
import { getMemberIds } from "../utils/couples.js";

/** Sets req.memberIds, the users whose data the request can reach. Must run after verifyToken. */
export const loadMembers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  req.memberIds = await getMemberIds(req.userId);
  next();
};
