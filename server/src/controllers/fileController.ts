import { Request, Response } from "express";
import { sendError } from "../middlewares/errorHandler.js";
import { StoredFile } from "../models/storedFileModel.js";

/**
 * @function getFile
 * @description Serves an image stored in the database. Public: its name cannot be guessed.
 */
export const getFile = async (req: Request, res: Response): Promise<void> => {
  try {
    const file = await StoredFile.findOne({ path: `${req.params.folder}/${req.params.filename}` });
    if (!file) {
      res.status(404).json({ error: "server.upload.errors.not_found" });
      return;
    }

    // A name is never reused: browsers can keep the image and spare the database
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.type(file.contentType).send(file.data);
  } catch (err: any) {
    sendError(res, err);
  }
};
