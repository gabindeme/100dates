import express, { Router } from "express";
import { verifyToken } from "../middlewares/verifyToken.js";
import { requireSelfOrAdmin } from "../middlewares/requireSelfOrAdmin.js";
import { uploadConfig } from "../configuration/storageConfig.js";
import { updateUserAvatar } from "../controllers/uploadController.js";

export const uploadRouter: Router = express.Router();

/**
 * @route POST /avatar/:id
 * @description Updates the avatar of a user by their ID.
 * @param {string} id - The ID of the user whose avatar is being updated.
 * @middleware verifyToken() - Ensures the user is authenticated to access this route.
 * @middleware requireSelfOrAdmin - Ensures the account belongs to the user, unless they are an admin.
 * @middleware uploadConfig.single("avatar") - Handles the file upload for the "avatar" field.
 */
uploadRouter.post("/avatar/:id", verifyToken(), requireSelfOrAdmin, uploadConfig.single("avatar"), updateUserAvatar);
