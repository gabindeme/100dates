import mongoose, { Document } from "mongoose";

export interface ICategory extends Document {
    _id: mongoose.Types.ObjectId;
    /** Owner of the category, or null for the default ones, shared by everyone. */
    userId: mongoose.Types.ObjectId | null;
    name: string;
    color: string;
    icon: string;
    isDefault: boolean;
}
