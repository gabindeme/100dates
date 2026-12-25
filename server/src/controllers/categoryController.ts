import { Request, Response } from "express";
import { Category } from "../models/categoryModel.js";
import { Dates } from "../models/datesModel.js";
import { createLog } from "./logController.js";
import { logLevels } from "../utils/enums/logLevels.js";
import { sendError } from "../middlewares/errorHandler.js";
import { parseBody } from "../validation/parseBody.js";
import { createCategorySchema, updateCategorySchema } from "../validation/schemas.js";

/** Categories a user can see and use: the default ones, their own and those of their partner. */
const visibleTo = (req: Request) => ({ $or: [{ userId: null, isDefault: true }, { userId: { $in: req.memberIds } }] });

/**
 * @function getCategories
 * @description Retrieves the default categories, and those of the user and their partner, sorted by name
 */
export const getCategories = async (req: Request, res: Response): Promise<void> => {
    try {
        const categories = await Category.find(visibleTo(req)).sort({ isDefault: -1, name: 1 });
        // Both partners may have brought a category with the same name: show it once, preferably with the user's colour
        const byName = new Map(categories.map((category) => [category.name, category]));
        categories.filter((category) => category.userId?.equals(req.userId)).forEach((category) => byName.set(category.name, category));

        res.status(200).json([...byName.values()]);
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
};

/**
 * @function createCategory
 * @description Creates a category that belongs to the user
 */
export const createCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, color, icon } = parseBody(createCategorySchema, req);

        const existingCategory = await Category.findOne({ name, ...visibleTo(req) });
        if (existingCategory) {
            res.status(400).json({ error: "server.categories.errors.already_exists" });
            return;
        }

        const category = await Category.create({
            userId: req.userId,
            name,
            color: color || "#6366f1",
            icon: icon || "",
            isDefault: false,
        });

        createLog({
            message: `Category '${name}' created successfully`,
            userId: req.userId,
            level: logLevels.INFO,
        });

        res.status(201).json(category);
    } catch (err: any) {
        sendError(res, err);
    }
};

/**
 * @function updateCategory
 * @description Updates a category of the user. Default categories are shared by everyone, hence read-only.
 */
export const updateCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        const changes = parseBody(updateCategorySchema, req);

        const category = await Category.findOne({ _id: req.params.id, ...visibleTo(req) });
        if (!category) {
            res.status(404).json({ error: "server.categories.errors.not_found" });
            return;
        }

        if (category.isDefault) {
            res.status(400).json({ error: "server.categories.errors.cannot_edit_default" });
            return;
        }

        const previousName = category.name;
        const isRenamed = changes.name !== undefined && changes.name !== previousName;
        if (isRenamed && (await Category.exists({ name: changes.name, _id: { $ne: category._id }, ...visibleTo(req) }))) {
            res.status(400).json({ error: "server.categories.errors.already_exists" });
            return;
        }

        // By name, to include the same category brought by the partner
        await Category.updateMany({ userId: { $in: req.memberIds }, name: previousName }, changes);
        category.set(changes);

        // Dates refer to their category by name
        if (isRenamed) {
            await Dates.updateMany({ userId: { $in: req.memberIds }, category: previousName }, { category: category.name });
        }

        createLog({
            message: `Category '${category.name}' updated successfully`,
            userId: req.userId,
            level: logLevels.INFO,
        });

        res.status(200).json(category);
    } catch (err: any) {
        sendError(res, err);
    }
};

/**
 * @function deleteCategory
 * @description Deletes a category of the user (only if not default)
 */
export const deleteCategory = async (req: Request, res: Response): Promise<void> => {
    try {
        const category = await Category.findOne({ _id: req.params.id, ...visibleTo(req) });

        if (!category) {
            res.status(404).json({ error: "server.categories.errors.not_found" });
            return;
        }

        if (category.isDefault) {
            res.status(400).json({ error: "server.categories.errors.cannot_delete_default" });
            return;
        }

        await Category.deleteMany({ userId: { $in: req.memberIds }, name: category.name });

        createLog({
            message: `Category '${category.name}' deleted successfully`,
            userId: req.userId,
            level: logLevels.INFO,
        });

        res.status(200).json({ message: "server.categories.messages.deleted" });
    } catch (err: any) {
        sendError(res, err);
    }
};
