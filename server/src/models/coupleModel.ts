import { InferSchemaType, Schema, model } from "mongoose";

const CoupleSchema = new Schema(
  {
    members: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], required: true },
  },
  { timestamps: true },
);

// Indexes each member separately: a user can only be in one couple, even if two invitations are accepted at once
CoupleSchema.index({ members: 1 }, { unique: true });

export type ICouple = InferSchemaType<typeof CoupleSchema>;
export const Couple = model("Couple", CoupleSchema);
