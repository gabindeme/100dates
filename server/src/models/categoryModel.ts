import { Schema, model } from "mongoose";
import { ICategory } from "../interfaces/ICategory.js";

const CategorySchema = new Schema<ICategory>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
        name: { type: String, required: true, trim: true },
        color: { type: String, default: "#6366f1" },
        icon: { type: String, default: "" },
        isDefault: { type: Boolean, default: false },
    },
    { timestamps: true },
);

// Two users can use the same name, but one user cannot use it twice
CategorySchema.index({ userId: 1, name: 1 }, { unique: true });

export const Category = model<ICategory>("Category", CategorySchema);
