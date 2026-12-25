import { Schema, model } from "mongoose";

/** An uploaded image. Kept well under the 16 MB limit of a MongoDB document by the resizing done before. */
const StoredFileSchema = new Schema(
  {
    path: { type: String, required: true, unique: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Lets the total size be computed without reading the images themselves
StoredFileSchema.index({ size: 1 });

export const StoredFile = model("StoredFile", StoredFileSchema);
