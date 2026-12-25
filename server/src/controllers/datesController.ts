import { Request, Response } from "express";
import { Dates } from "../models/datesModel.js";
import { addStarterIdeas } from "../database/starterIdeas.js";
import { createLog } from "./logController.js";
import { logLevels } from "../utils/enums/logLevels.js";
import { deleteFileQuietly } from "../storage/fileStorage.js";
import { getPagination } from "../utils/getPagination.js";
import { saveImage } from "../utils/processImage.js";
import { sendError } from "../middlewares/errorHandler.js";
import { parseBody } from "../validation/parseBody.js";
import { createDateSchema, toggleDateSchema, updateDateSchema } from "../validation/schemas.js";

const MAX_IMAGES = 5;
const SORTABLE_FIELDS = ["title", "createdAt", "date_realised"];

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * @function getDates
 * @description Retrieves the dates of the user and their partner with pagination, search, filters and sorting.
 * @returns {Object} JSON response with the page of dates, the number of matching dates (count) and of all dates (total).
 */
export const getDates = async (req: Request, res: Response): Promise<void> => {
  const { skip, limit } = getPagination(req.query);
  const { category, done, search } = req.query;
  const sortBy = SORTABLE_FIELDS.includes(req.query.sortBy as string) ? (req.query.sortBy as string) : "createdAt";
  const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

  try {
    // Always filter by the user and their partner
    const filter: any = { userId: { $in: req.memberIds } };

    if (typeof category === "string" && category && category !== "all") {
      filter.category = category;
    }

    if (done === "true" || done === "false") {
      filter.done = done === "true";
    }

    if (typeof search === "string" && search.trim()) {
      const pattern = { $regex: escapeRegex(search.trim()), $options: "i" };
      filter.$or = [{ title: pattern }, { notes: pattern }, { category: pattern }];
    }

    const query = Dates.find(filter)
      // The id makes the order stable from one page to the next
      .sort({ [sortBy]: sortOrder, _id: sortOrder })
      .skip(skip)
      .limit(limit);

    // Otherwise "Zoo" comes before "apéro", and "Été" after everything else
    if (sortBy === "title") {
      query.collation({ locale: "fr" });
    }

    const [dates, count, total] = await Promise.all([
      query,
      Dates.countDocuments(filter),
      Dates.countDocuments({ userId: { $in: req.memberIds } }),
    ]);

    res.status(200).json({ dates, count, total });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function getDateStats
 * @description Retrieves the totals of the user and their last completed date, for the home page.
 */
export const getDateStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const [total, completed, lastCompleted] = await Promise.all([
      Dates.countDocuments({ userId: { $in: req.memberIds } }),
      Dates.countDocuments({ userId: { $in: req.memberIds }, done: true }),
      Dates.findOne({ userId: { $in: req.memberIds }, done: true, date_realised: { $ne: null } }).sort({ date_realised: -1 }),
    ]);

    res.status(200).json({ total, completed, pending: total - completed, lastCompleted });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function getDateSuggestions
 * @description Picks three random dates among those still to do.
 */
export const getDateSuggestions = async (req: Request, res: Response): Promise<void> => {
  try {
    const dates = await Dates.aggregate([{ $match: { userId: { $in: req.memberIds }, done: false } }, { $sample: { size: 3 } }]);
    res.status(200).json({ dates });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function addStarterDates
 * @description Adds the 100 starter ideas to the dates of the user, for those who do not want to start from scratch.
 */
export const addStarterDates = async (req: Request, res: Response): Promise<void> => {
  try {
    const added = await addStarterIdeas(req.userId, req.memberIds);

    createLog({ message: `Added ${added} starter ideas`, userId: req.userId, level: logLevels.INFO });

    res.status(201).json({ added, message: "server.dates.messages.starter_added" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function createDate
 * @description Creates a new date activity.
 */
export const createDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, notes, category } = parseBody(createDateSchema, req);

    const date = await Dates.create({
      userId: req.userId,
      title,
      category,
      notes: notes || "",
      date_realised: null,
      done: false,
      images: []
    });

    createLog({
      message: `Date '${title}' created successfully`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(201).json(date);
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function updateDate
 * @description Updates a date's details.
 */
export const updateDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const changes = parseBody(updateDateSchema, req);

    const date = await Dates.findOneAndUpdate({ _id: req.params.id, userId: { $in: req.memberIds } }, changes, { returnDocument: "after" });
    if (!date) {
      res.status(404).json({ error: "server.dates.errors.not_found" });
      return;
    }

    createLog({
      message: `Date '${date.title}' updated successfully`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json(date);
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function toggleDateDone
 * @description Toggles the done status of a date.
 */
export const toggleDateDone = async (req: Request, res: Response): Promise<void> => {
  try {
    const { done, date_realised } = parseBody(toggleDateSchema, req);

    const date = await Dates.findOneAndUpdate(
      { _id: req.params.id, userId: { $in: req.memberIds } },
      { done, date_realised: done ? date_realised || new Date() : null },
      { returnDocument: "after" },
    );
    if (!date) {
      res.status(404).json({ error: "server.dates.errors.not_found" });
      return;
    }

    createLog({
      message: `Date '${date.title}' marked as ${done ? "done" : "not done"}`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json(date);
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function deleteDate
 * @description Deletes a date activity.
 */
export const deleteDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const date = await Dates.findOneAndDelete({ _id: req.params.id, userId: { $in: req.memberIds } });
    if (!date) {
      res.status(404).json({ error: "server.dates.errors.not_found" });
      return;
    }

    await Promise.all(date.images.map(deleteFileQuietly));

    createLog({
      message: `Date '${date.title}' deleted successfully`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json({ message: "server.dates.messages.deleted" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function uploadDateImages
 * @description Uploads images for a date.
 */
export const uploadDateImages = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const files = req.files as Express.Multer.File[];

  if (!files || files.length === 0) {
    res.status(400).json({ error: "server.upload.errors.no_files" });
    return;
  }

  try {
    // Verify the date belongs to the user or their partner
    const date = await Dates.findOne({ _id: id, userId: { $in: req.memberIds } });

    if (!date) {
      res.status(404).json({ error: "server.dates.errors.not_found" });
      return;
    }

    // Check max images limit
    const currentCount = date.images?.length || 0;
    if (currentCount + files.length > MAX_IMAGES) {
      res.status(400).json({ error: "server.upload.errors.max_images" });
      return;
    }

    // All or nothing: if one image is refused, those already stored must not be left behind
    const uploads = await Promise.allSettled(files.map((file) => saveImage(file.buffer, `date_${id}`, "dates")));
    const newImageUrls = uploads.flatMap((upload) => (upload.status === "fulfilled" ? [upload.value] : []));
    const failure = uploads.find((upload) => upload.status === "rejected");
    if (failure) {
      await Promise.all(newImageUrls.map(deleteFileQuietly));
      throw failure.reason;
    }

    date.images = [...(date.images || []), ...newImageUrls];
    await date.save();

    createLog({
      message: `${files.length} image(s) uploaded for date '${date.title}'`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json({ images: date.images, message: "server.upload.messages.images_success" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function deleteDateImage
 * @description Deletes a specific image from a date.
 */
export const deleteDateImage = async (req: Request, res: Response): Promise<void> => {
  const { id, filename } = req.params;

  try {
    // Verify the date belongs to the user or their partner
    const date = await Dates.findOne({ _id: id, userId: { $in: req.memberIds } });

    if (!date) {
      res.status(404).json({ error: "server.dates.errors.not_found" });
      return;
    }

    const imageUrl = date.images?.find((img) => img.split("/").pop() === filename);
    if (!imageUrl) {
      res.status(404).json({ error: "server.upload.errors.image_not_found" });
      return;
    }

    // Remove from database
    date.images = date.images.filter((img) => img !== imageUrl);
    await date.save();

    await deleteFileQuietly(imageUrl);

    createLog({
      message: `Image '${filename}' deleted from date '${date.title}'`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json({ images: date.images, message: "server.upload.messages.image_deleted" });
  } catch (err: any) {
    sendError(res, err);
  }
};
