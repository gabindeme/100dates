import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../../../src/app.js";
import { migrateSharedCategories, seedDefaultCategories } from "../../../src/database/seedCategories.js";
import { Category } from "../../../src/models/categoryModel.js";
import { Dates } from "../../../src/models/datesModel.js";
import { User } from "../../../src/models/userModel.js";
import { IUser } from "../../../src/interfaces/IUser.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";
import { adminUser, regularUser } from "../../fixtures/index.js";

let user: IUser;
let other: IUser;

const call = (who: IUser, method: "get" | "post" | "put" | "delete", id = "") =>
  request(app)[method](`/api/categories/${id}`).set("Authorization", `Bearer ${generateAccessToken(who._id)}`);
const names = async (who: IUser) => (await call(who, "get")).body.map((category: { name: string }) => category.name);

beforeEach(async () => {
  user = await User.create(regularUser);
  other = await User.create(adminUser);
  await seedDefaultCategories();
});

describe("categories", () => {
  it("should list the default ones and those of the user only", async () => {
    await Category.create({ userId: user._id, name: "Mine" });
    await Category.create({ userId: other._id, name: "Theirs" });

    expect(await names(user)).toHaveLength(7);
    expect(await names(user)).toContain("Mine");
    expect(await names(user)).not.toContain("Theirs");
  });

  it("should let two users pick the same name, but not one user twice", async () => {
    expect((await call(user, "post").send({ name: "Voyage" })).status).toBe(201);
    expect((await call(other, "post").send({ name: "Voyage" })).status).toBe(201);

    for (const name of ["Voyage", "Sport"]) {
      const response = await call(user, "post").send({ name });
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("server.categories.errors.already_exists");
    }
  });

  it("should refuse an invalid colour", async () => {
    expect((await call(user, "post").send({ name: "A", color: "red;background:url(//evil.test)" })).status).toBe(400);
  });

  it("should not let anyone edit or delete a default category", async () => {
    const category = await Category.findOne({ name: "Sport" });
    const edit = await call(other, "put", category!._id.toString()).send({ name: "Hacked" });
    const remove = await call(other, "delete", category!._id.toString());

    expect(edit.body.error).toBe("server.categories.errors.cannot_edit_default");
    expect(remove.body.error).toBe("server.categories.errors.cannot_delete_default");
    expect(await Category.countDocuments({ name: "Sport" })).toBe(1);
  });

  it("should not let a user touch the category of another", async () => {
    const category = await Category.create({ userId: other._id, name: "Theirs" });

    expect((await call(user, "put", category._id.toString()).send({ name: "Hacked" })).status).toBe(404);
    expect((await call(user, "delete", category._id.toString())).status).toBe(404);
    expect(await names(other)).toContain("Theirs");
  });

  it("should rename a category in the dates of its owner only", async () => {
    const category = await Category.create({ userId: user._id, name: "Voyage" });
    await Dates.create({ userId: user._id, title: "Rome", category: "Voyage" });
    await Dates.create({ userId: other._id, title: "Oslo", category: "Voyage" });

    const response = await call(user, "put", category._id.toString()).send({ name: "Week-end", color: "#123456" });

    expect(response.body).toMatchObject({ name: "Week-end", color: "#123456" });
    expect((await Dates.findOne({ title: "Rome" }))?.category).toBe("Week-end");
    expect((await Dates.findOne({ title: "Oslo" }))?.category).toBe("Voyage");
  });

  it("should delete a category of the user", async () => {
    const category = await Category.create({ userId: user._id, name: "Mine" });
    expect((await call(user, "delete", category._id.toString())).status).toBe(200);
    expect(await names(user)).not.toContain("Mine");
  });
});

describe("migration of the shared categories", () => {
  it("should give each shared category to the users who need it, once", async () => {
    // As stored by the previous version: no userId, and names unique across all users
    await Category.collection.createIndex({ name: 1 }, { unique: true });
    await Category.collection.deleteMany({});
    await Category.collection.insertMany([
      { name: "Sport", color: "#22c55e", icon: "dumbbell", isDefault: true },
      { name: "Voyage", color: "#111111", icon: "", isDefault: false },
      { name: "Unused", color: "#222222", icon: "", isDefault: false },
    ]);
    await Dates.create({ userId: user._id, title: "Rome", category: "Voyage" });
    await Dates.create({ userId: other._id, title: "Oslo", category: "Voyage" });

    await migrateSharedCategories();
    await seedDefaultCategories();
    await migrateSharedCategories();

    expect(await Category.countDocuments({ isDefault: true })).toBe(6);
    const voyages = await Category.find({ name: "Voyage" }).lean();
    expect(voyages.map((category) => String(category.userId)).sort()).toEqual([String(user._id), String(other._id)].sort());
    expect(voyages.every((category) => category.color === "#111111")).toBe(true);
    // "user" is the oldest account
    expect(String((await Category.findOne({ name: "Unused" }))?.userId)).toBe(String(user._id));
  });
});
