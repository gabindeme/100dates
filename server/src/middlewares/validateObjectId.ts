import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

/** `router.param` callback answering 404 when an id cannot exist, instead of a 500 from the database driver. */
export const validateObjectId =
  (error: string) =>
  (req: Request, res: Response, next: NextFunction, id: string): void => {
    if (!mongoose.isValidObjectId(id)) {
      res.status(404).json({ error });
      return;
    }
    next();
  };
