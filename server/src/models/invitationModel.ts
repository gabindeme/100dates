import { Schema, model } from "mongoose";

const InvitationSchema = new Schema(
  {
    // One invitation per user: a new one replaces, and so revokes, the previous one
    inviterId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    code: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// MongoDB deletes the expired invitations by itself
InvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Invitation = model("Invitation", InvitationSchema);
