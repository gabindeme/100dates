import mongoose from "mongoose";
import request from "supertest";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { app } from "../../../src/app.js";
import { User } from "../../../src/models/userModel.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";
import { adminUser, oldAvatarExists, pngImage, regularUser, userAdminWithAvatar, writeOldAvatar } from "../../fixtures/index.js";

const upload = (id: unknown, by: { _id: mongoose.Types.ObjectId }) =>
  request(app)
    .post(`/api/uploads/avatar/${id}`)
    .set("Authorization", `Bearer ${generateAccessToken(by._id)}`);

describe("POST /api/uploads/avatar/:id", () => {
  it("should return an error if no file is provided", async () => {
    const user = await User.create(adminUser);
    const response = await upload(user._id, user);

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("server.upload.errors.no_file");
  });

  it("should return an error if no user is found", async () => {
    const user = await User.create(adminUser);
    const response = await upload(new mongoose.Types.ObjectId(), user);

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("server.global.errors.no_such_user");
  });

  it("should not let a user change the avatar of another account", async () => {
    const admin = await User.create(adminUser);
    const user = await User.create(regularUser);
    const response = await upload(admin._id, user).attach("avatar", pngImage, "avatar.png");

    expect(response.statusCode).toBe(403);
    expect((await User.findById(admin._id))?.avatar).toBe("");
  });

  it.each([
    ["a text file", Buffer.from("Hello, world!"), "hello.txt", "text/plain"],
    ["an SVG", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), "a.svg", "image/svg+xml"],
    ["an SVG disguised as a PNG", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), "a.png", "image/png"],
  ])("should refuse %s", async (_name, content, filename, contentType) => {
    const user = await User.create(regularUser);
    const response = await upload(user._id, user).attach("avatar", content, { filename, contentType });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("server.upload.errors.invalid_file_type");
  });

  it("should return a JSON error if the file is too large", async () => {
    const user = await User.create(regularUser);
    const response = await upload(user._id, user).attach("avatar", Buffer.alloc(4 * 1024 * 1024), "avatar.png");

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("server.upload.errors.limit");
  });

  it("should store the avatar as WebP and delete the old one", async () => {
    await writeOldAvatar();
    const user = await User.create(userAdminWithAvatar);
    const response = await upload(user._id, user).attach("avatar", pngImage, "../../evil.png");

    expect(response.statusCode).toBe(200);
    expect(response.body.message).toBe("server.upload.messages.avatar_success");
    expect(await oldAvatarExists()).toBe(false);

    const { avatar } = response.body.user;
    expect(avatar).toMatch(/\/uploads\/avatars\/avatar_[\w-]+\.webp$/);
    const served = await request(app).get(new URL(avatar).pathname);
    expect(served.status).toBe(200);
    expect(served.headers["content-type"]).toBe("image/webp");
    expect(await sharp(served.body).metadata()).toMatchObject({ format: "webp", width: 20, height: 10 });
    expect(served.headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("should keep the old avatar when the new one is refused", async () => {
    await writeOldAvatar();
    const user = await User.create(userAdminWithAvatar);
    await upload(user._id, user).attach("avatar", Buffer.from("nope"), "avatar.png");
    expect(await oldAvatarExists()).toBe(true);
  });

  it("should return a 500 error if there is a server problem", async () => {
    const user = await User.create(adminUser);
    vi.spyOn(User, "findById").mockRejectedValueOnce(new Error("Test error"));
    const response = await upload(user._id, user);

    expect(response.statusCode).toBe(500);
    expect(response.body.error).toBe("Test error");
  });
});
