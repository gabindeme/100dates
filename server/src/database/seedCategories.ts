import { Category } from "../models/categoryModel.js";
import { Dates } from "../models/datesModel.js";
import { User } from "../models/userModel.js";

const DEFAULT_CATEGORIES = [
  { name: "Romantique", color: "#ec4899", icon: "heart" },
  { name: "Aventure", color: "#f97316", icon: "mountain" },
  { name: "Culture", color: "#8b5cf6", icon: "book" },
  { name: "Gastronomie", color: "#eab308", icon: "utensils" },
  { name: "Sport", color: "#22c55e", icon: "dumbbell" },
  { name: "Détente", color: "#06b6d4", icon: "spa" },
];

/** Creates the default categories that do not exist yet. They belong to nobody and are read-only. */
export const seedDefaultCategories = async (): Promise<void> => {
  for (const category of DEFAULT_CATEGORIES) {
    await Category.updateOne({ userId: null, name: category.name }, { $setOnInsert: { ...category, isDefault: true } }, { upsert: true });
  }
};

/**
 * Custom categories used to be shared by all users. Gives each of them to the users whose dates use it,
 * or to the oldest account when nobody does. Does nothing once every category has an owner.
 */
export const migrateSharedCategories = async (): Promise<void> => {
  // Names used to be unique across all users; Mongoose never drops an index by itself
  const indexes = await Category.collection.indexes().catch(() => []);
  if (indexes.some((index) => index.name === "name_1" && index.unique)) {
    await Category.collection.dropIndex("name_1");
  }

  const sharedCategories = await Category.find({ userId: null, isDefault: { $ne: true } });
  if (sharedCategories.length === 0) return;

  const oldestUser = await User.findOne().sort({ createdAt: 1 });

  for (const category of sharedCategories) {
    const users = await Dates.distinct("userId", { category: category.name });
    const owners = users.length > 0 ? users : oldestUser ? [oldestUser._id] : [];
    if (owners.length === 0) continue;

    const { name, color, icon } = category;
    // Copies first: if this is interrupted, the shared category is still there to start again from
    for (const userId of owners.slice(1)) {
      await Category.updateOne({ userId, name }, { $setOnInsert: { color, icon, isDefault: false } }, { upsert: true });
    }
    category.userId = owners[0];
    await category.save();
  }

  console.log(`${sharedCategories.length} shared categories now belong to their users`);
};
