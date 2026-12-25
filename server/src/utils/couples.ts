import mongoose from "mongoose";
import { Category } from "../models/categoryModel.js";
import { Couple } from "../models/coupleModel.js";
import { Dates } from "../models/datesModel.js";
import { Invitation } from "../models/invitationModel.js";

type Id = mongoose.Types.ObjectId;

/** Ids of the users whose dates and categories a user shares: themselves, and their partner if they have one. */
export const getMemberIds = async (userId: Id): Promise<Id[]> => {
  const couple = await Couple.findOne({ members: userId }).lean();
  return couple ? couple.members : [userId];
};

/** Gives a user their own copy of the partner's categories that their dates use. */
const keepUsedCategories = async (userId: Id, partnerId: Id): Promise<void> => {
  const usedNames = await Dates.distinct("category", { userId });
  const categories = await Category.find({ userId: partnerId, name: { $in: usedNames } });
  for (const { name, color, icon } of categories) {
    await Category.updateOne({ userId, name }, { $setOnInsert: { color, icon, isDefault: false } }, { upsert: true });
  }
};

/**
 * Separates a user from their partner. Nothing is deleted: everyone keeps the dates they created.
 * @returns false when the user has no partner.
 */
export const unlinkCouple = async (userId: Id): Promise<boolean> => {
  const couple = await Couple.findOne({ members: userId });
  if (!couple) return false;

  const [first, second] = couple.members;
  await keepUsedCategories(first, second);
  await keepUsedCategories(second, first);
  await couple.deleteOne();
  return true;
};

/** To call when an account is deleted, so that the partner can use the app alone, or link someone else. */
export const forgetUserLinks = async (userId: Id): Promise<void> => {
  await Invitation.deleteOne({ inviterId: userId });
  await unlinkCouple(userId);
};
