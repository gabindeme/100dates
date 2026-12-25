import { randomBytes } from "crypto";
import { Request, Response } from "express";
import { sendError } from "../middlewares/errorHandler.js";
import { Couple } from "../models/coupleModel.js";
import { Invitation } from "../models/invitationModel.js";
import { User } from "../models/userModel.js";
import { getMemberIds, unlinkCouple } from "../utils/couples.js";
import { logLevels } from "../utils/enums/logLevels.js";
import { HttpError } from "../utils/httpError.js";
import { createLog } from "./logController.js";

const INVITATION_LIFETIME = 7 * 24 * 60 * 60 * 1000; // 7 days

/** What a user can see of the other one. The email stays private. */
const PUBLIC_FIELDS = "name forename username avatar";

const findInvitation = async (code: unknown) => {
  // MongoDB can take a minute to delete an expired invitation
  const invitation = await Invitation.findOne({ code: String(code), expiresAt: { $gt: new Date() } });
  const inviter = invitation && (await User.findById(invitation.inviterId).select(PUBLIC_FIELDS));
  if (!invitation || !inviter) {
    throw new HttpError(404, "server.couple.errors.invitation_invalid");
  }
  return { invitation, inviter };
};

/**
 * @function getCouple
 * @description Retrieves the partner of the user, or their pending invitation.
 */
export const getCouple = async (req: Request, res: Response): Promise<void> => {
  try {
    const partnerId = (await getMemberIds(req.userId)).find((id) => !id.equals(req.userId));
    const [partner, invitation] = await Promise.all([
      partnerId ? User.findById(partnerId).select(PUBLIC_FIELDS) : null,
      Invitation.findOne({ inviterId: req.userId, expiresAt: { $gt: new Date() } }).select("code expiresAt"),
    ]);
    res.status(200).json({ partner, invitation });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function createInvitation
 * @description Creates an invitation, which replaces the previous one of the user.
 */
export const createInvitation = async (req: Request, res: Response): Promise<void> => {
  try {
    if (await Couple.exists({ members: req.userId })) {
      throw new HttpError(409, "server.couple.errors.already_linked");
    }

    const { code, expiresAt } = await Invitation.findOneAndUpdate(
      { inviterId: req.userId },
      { code: randomBytes(18).toString("base64url"), expiresAt: new Date(Date.now() + INVITATION_LIFETIME) },
      { upsert: true, returnDocument: "after" },
    );
    res.status(201).json({ code, expiresAt });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function cancelInvitation
 * @description Revokes the pending invitation of the user.
 */
export const cancelInvitation = async (req: Request, res: Response): Promise<void> => {
  try {
    await Invitation.deleteOne({ inviterId: req.userId });
    res.status(200).json({ message: "server.couple.messages.invitation_cancelled" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function getInvitation
 * @description Tells who sent an invitation. Public: the code is the secret, and the guest may not have an account yet.
 */
export const getInvitation = async (req: Request, res: Response): Promise<void> => {
  try {
    const { inviter } = await findInvitation(req.params.code);
    res.status(200).json({ inviter: { forename: inviter.forename, avatar: inviter.avatar } });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function acceptInvitation
 * @description Links the user with the author of the invitation.
 */
export const acceptInvitation = async (req: Request, res: Response): Promise<void> => {
  try {
    const { invitation, inviter } = await findInvitation(req.params.code);

    if (invitation.inviterId.equals(req.userId)) {
      throw new HttpError(400, "server.couple.errors.own_invitation");
    }

    const members = [invitation.inviterId, req.userId];
    if (await Couple.exists({ members: { $in: members } })) {
      throw new HttpError(409, "server.couple.errors.already_linked");
    }

    try {
      await Couple.create({ members });
    } catch (err: any) {
      // Someone else was linked in the meantime: the unique index has the last word
      throw err.code === 11000 ? new HttpError(409, "server.couple.errors.already_linked") : err;
    }
    await Invitation.deleteMany({ inviterId: { $in: members } });

    createLog({ message: `Linked with ${inviter.username}`, userId: req.userId, level: logLevels.INFO });

    res.status(201).json({ partner: inviter, message: "server.couple.messages.linked" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function leaveCouple
 * @description Separates the user from their partner. Everyone keeps the dates they created.
 */
export const leaveCouple = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!(await unlinkCouple(req.userId))) {
      throw new HttpError(404, "server.couple.errors.not_linked");
    }

    createLog({ message: "Unlinked from their partner", userId: req.userId, level: logLevels.INFO });

    res.status(200).json({ message: "server.couple.messages.unlinked" });
  } catch (err: any) {
    sendError(res, err);
  }
};
