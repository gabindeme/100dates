import { Schema, model } from "mongoose";
import { IDates } from "../interfaces/IDates.js";

const DatesSchema = new Schema<IDates>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    notes: { type: String, default: "", trim: true },
    category: { type: String, required: true, trim: true },
    images: { type: [String], default: [] },
    done: { type: Boolean, default: false },
    date_realised: { type: Date, default: null },
  },
  { timestamps: true },
);

DatesSchema.index({ userId: 1, createdAt: -1 });

export const Dates = model<IDates>("Dates", DatesSchema);
