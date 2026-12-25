import express, { Router } from "express";
import { getDates, getDateStats, getDateSuggestions, addStarterDates, createDate, updateDate, deleteDate, toggleDateDone, uploadDateImages, deleteDateImage } from "../controllers/datesController.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { loadMembers } from "../middlewares/loadMembers.js";
import { validateObjectId } from "../middlewares/validateObjectId.js";
import { dateImagesUpload } from "../configuration/dateImagesConfig.js";

export const datesRouter: Router = express.Router();

// All routes require authentication
datesRouter.use(verifyToken(), loadMembers);
datesRouter.param("id", validateObjectId("server.dates.errors.not_found"));

// GET /api/dates - Get all dates with pagination and filters
datesRouter.get("/", getDates);

// GET /api/dates/stats - Get the totals and the last completed date
datesRouter.get("/stats", getDateStats);

// GET /api/dates/suggestions - Get random dates that are still to do
datesRouter.get("/suggestions", getDateSuggestions);

// POST /api/dates/starter - Add the 100 starter ideas
datesRouter.post("/starter", addStarterDates);

// POST /api/dates - Create a new date
datesRouter.post("/", createDate);

// PUT /api/dates/:id - Update a date
datesRouter.put("/:id", updateDate);

// PATCH /api/dates/:id/toggle - Toggle done status
datesRouter.patch("/:id/toggle", toggleDateDone);

// DELETE /api/dates/:id - Delete a date
datesRouter.delete("/:id", deleteDate);

// POST /api/dates/:id/images - Upload images for a date
datesRouter.post("/:id/images", dateImagesUpload.array("images", 5), uploadDateImages);

// DELETE /api/dates/:id/images/:filename - Delete a specific image
datesRouter.delete("/:id/images/:filename", deleteDateImage);
