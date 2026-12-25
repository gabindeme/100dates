import { Request, Response } from "express";
import { User } from "../models/userModel.js";
import { sendError } from "../middlewares/errorHandler.js";
import { deleteFileQuietly } from "../storage/fileStorage.js";
import { saveImage } from "../utils/processImage.js";

/**
 * @function updateUserAvatar
 * @description Re-encodes and stores a new avatar, then deletes the previous one.
 * @param {string} req.params.id - The ID of the user whose avatar is being updated.
 * @param {Object} req.file - The uploaded file containing the user's new avatar.
 * @returns {Object} JSON response with success or error message.
 */
export const updateUserAvatar = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      res.status(400).json({ error: "server.global.errors.no_such_user" });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "server.upload.errors.no_file" });
      return;
    }

    const previousAvatar = user.avatar;
    user.avatar = await saveImage(req.file.buffer, `avatar_${user._id}`, "avatars");
    await user.save();
    await deleteFileQuietly(previousAvatar);

    res.status(200).json({
      message: "server.upload.messages.avatar_success",
      user,
    });
  } catch (err: any) {
    sendError(res, err);
  }
};
