import express, { Router } from "express";
import { getConnectedUser, login, logout, register, signInWithGoogle } from "../controllers/authenticationController.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { createAuthLimiter } from "../middlewares/authLimiter.js";

export const authRouter: Router = express.Router();

// Shared by the routes below, which can be used to guess passwords or probe accounts
const authLimiter = createAuthLimiter(Number(process.env.AUTH_RATE_LIMIT) || 20);

/**
 * @route POST /login
 * @description Authenticates a user with their credentials (e.g., email and password).
 */
authRouter.post("/login", authLimiter, login);

/**
 * @route POST /google
 * @description Authenticates a user using Google OAuth.
 * @body {Object} - Contains the Firebase ID token of the user (idToken).
 */
authRouter.post("/login/google", authLimiter, signInWithGoogle);

/**
 * @route POST /register
 * @description Registers a new user with the provided details.
 */
authRouter.post("/register", authLimiter, register);

/**
 * @route GET /logout
 * @description Logs out the currently authenticated user.
 * @middleware verifyToken() - Ensures the user is authenticated before logging out.
 */
authRouter.get("/logout", verifyToken(), logout);

/**
 * @route GET /me
 * @description Fetches the currently authenticated user's information.
 * @middleware verifyToken() - Ensures the user is authenticated by validating the JWT token.
 */
authRouter.get("/me", verifyToken(), getConnectedUser);
