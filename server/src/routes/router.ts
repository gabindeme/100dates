import express, { Request, Response, Router } from "express";

import { userRouter } from "./usersRoutes.js";
import { authRouter } from "./authenticationRoutes.js";
import { configRouter } from "./configRoutes.js";
import { logRouter } from "./logsRoutes.js";
import { uploadRouter } from "./uploadRoutes.js";
import { datesRouter } from "./datesRoutes.js";
import { categoryRouter } from "./categoryRoutes.js";
import { coupleRouter } from "./coupleRoutes.js";

import { getFile } from "../controllers/fileController.js";

export const router: Router = express.Router();

// // API routes
router.use("/api/users", userRouter); // User-related routes
router.use("/api/auth", authRouter); // Authentication routes
router.use("/api/logs", logRouter); // Logging routes
router.use("/api/config", configRouter); // Config routes
router.use("/api/dates", datesRouter); // Dates routes
router.use("/api/categories", categoryRouter); // Categories routes
router.use("/api/couple", coupleRouter); // Link between two partners

// // UPLOADS routes
router.use("/api/uploads", uploadRouter); // File upload routes
router.get("/uploads/:folder/:filename", getFile); // Serve uploaded files

/**
 * @route GET /api/ping
 * @description Healthcheck to check if the server is running.
 * @access Public
 * @returns {object} Returns a JSON object with a message property indicating the server is running.
 */
router.get("/api/ping", (req: Request, res: Response) => {
  res.status(200).json({ message: "The server is running!" });
});

/**
 * @route ALL *
 * @description Handles all other routes and returns a 404 error if the route is not found.
 * @access Public
 * @returns {object} Returns a JSON object with an error property indicating the route was not found.
 */
router.use("/", (req: Request, res: Response) => {
  res.status(404).json({ error: `The requested route ${req.originalUrl} was not found` });
});
