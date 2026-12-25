import multer from "multer";
import { Constants } from "../constants/constants.js";

// Avatars are kept in memory, then re-encoded before being stored
export const uploadConfig = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Constants.AVATAR_MAX_SIZE,
    files: 1,
  },
});
