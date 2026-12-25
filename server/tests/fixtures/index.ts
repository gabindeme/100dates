import mongoose from "mongoose";
import { logLevels } from "../../src/utils/enums/logLevels";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { StoredFile } from "../../src/models/storedFileModel";

export const basicLog = {
  message: "Log message",
  userId: new mongoose.Types.ObjectId(),
  level: logLevels.INFO,
};

export const adminUser = {
  name: "Admin User",
  forename: "admin",
  username: "admin",
  email: "admin@gmail.com",
  password: "admin123",
  role: "admin",
};

export const userWithSameEmail = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "admin@gmail.com",
  password: "Abcdef1@",
};

export const userWithSameUsername = {
  name: "Regular User",
  forename: "user",
  username: "admin",
  email: "user@gmail.com",
  password: "Abcdef1@",
};

export const invalidRoleUser = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "user@gmail.com",
  password: "Abcdef1@",
  role: "invalidRole",
};

export const regularUser = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "user@gmail.com",
  password: "Abcdef1@",
};

const oldAvatarPath = "avatars/_test_old-avatar.png";
const oldAvatarUrl = `http://localhost:3000/uploads/${oldAvatarPath}`;

export const writeOldAvatar = () =>
  StoredFile.create({ path: oldAvatarPath, contentType: "image/png", size: 10, data: Buffer.from("old avatar") });
export const oldAvatarExists = async () => (await StoredFile.exists({ path: oldAvatarPath })) !== null;

export const pngImage = await sharp({ create: { width: 20, height: 10, channels: 3, background: "#ec4899" } })
  .png()
  .toBuffer();

export const userAdminWithAvatar = {
  username: "test",
  email: "test@gmail.com",
  password: "testPassword",
  role: "admin",
  name: "test",
  forename: "test",
  avatar: oldAvatarUrl,
};

export const userWithAvatarAndHashPassword = {
  username: "test",
  email: "test@gmail.com",
  password: await bcrypt.hash("Abcdef1@", 10),
  name: "test",
  forename: "Test",
  avatar: oldAvatarUrl,
};

export const userWithHashPassword = {
  username: "test",
  email: "test@gmail.com",
  password: await bcrypt.hash("Abcdef1@", 10),
  name: "test",
  forename: "Test",
};

export const registerUser = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "user@gmail.com",
  password: "Abcdef1@",
  confirmPassword: "Abcdef1@",
};

export const badPasswordRegisterUser = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "user@gmail.com",
  password: "aa",
  confirmPassword: "aa",
};

export const badConfirmPasswordRegisterUser = {
  name: "Regular User",
  forename: "user",
  username: "user",
  email: "user@gmail.com",
  password: "Abcdef1@",
  confirmPassword: "Abcdef1@f",
};

export const googlePhotoURL = "https://lh3.googleusercontent.com/a/photo=s96-c";
