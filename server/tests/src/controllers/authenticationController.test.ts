import { describe, it, expect, vitest, beforeEach, vi } from "vitest";
import "dotenv/config";
import request from "supertest";
import { isGoogleAuthConfigured, verifyGoogleIdToken } from "../../../src/configuration/firebaseConfig.js";
import { saveAvatarFromUrl } from "../../../src/utils/saveAvatarFromUrl.js";
import * as avatars from "../../../src/utils/generateRandomAvatar.js";
import { User } from "../../../src/models/userModel.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";

//Import server and app
import { app } from "../../../src/app.js";
import {
  badConfirmPasswordRegisterUser,
  badPasswordRegisterUser,
  registerUser,
  regularUser,
  googlePhotoURL,
  userWithSameEmail,
  userWithSameUsername,
} from "../../fixtures/index.js";
import { authTypes } from "../../../src/utils/enums/authTypes.js";

vi.mock("../../../src/configuration/firebaseConfig.js", () => ({
  storageBucket: null,
  isGoogleAuthConfigured: vi.fn(),
  verifyGoogleIdToken: vi.fn(),
}));
vi.mock("../../../src/utils/saveAvatarFromUrl.js", () => ({ saveAvatarFromUrl: vi.fn() }));

const googleUser = { name: "Google", forename: "User", username: "guser", password: "Abcdef1@", confirmPassword: "Abcdef1@", idToken: "valid" };

beforeEach(() => {
  vi.mocked(isGoogleAuthConfigured).mockReturnValue(true);
  vi.mocked(verifyGoogleIdToken).mockImplementation(async (idToken) => {
    if (idToken !== "valid") throw new Error("Invalid token");
    return { email: "google@gmail.com", picture: googlePhotoURL };
  });
  vi.mocked(saveAvatarFromUrl).mockResolvedValue("https://storage.test/avatar.webp");
});

describe("POST /api/auth/register", () => {
  it("should return a 201 status, create an account and stock the token into the cookies", async () => {
    const response = await request(app).post("/api/auth/register").send(registerUser);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe("server.auth.messages.register_success");
    expect(response.body.user.auth_type).toBe(authTypes.LOCAL);
    expect(response.body.password).toBe(undefined);
    expect(response.body.user.avatar).toContain("uploads/avatars/avatar_");
  });

  it("should not let the client choose a Google account or an avatar without a token", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...registerUser, photoURL: "https://internal.test/secret", auth_type: "google", role: "admin" });

    expect(response.status).toBe(201);
    expect(response.body.user.auth_type).toBe(authTypes.LOCAL);
    expect(saveAvatarFromUrl).not.toHaveBeenCalled();
  });

  it("should use the email and picture of the verified token for a Google account", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...googleUser, email: "victim@gmail.com" });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      email: "google@gmail.com",
      auth_type: authTypes.GOOGLE,
      avatar: "https://storage.test/avatar.webp",
    });
  });

  it("should refuse a Google account with an invalid token", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...googleUser, idToken: "forged" });

    expect(response.status).toBe(401);
    expect(await User.countDocuments()).toBe(0);
  });

  it("should generate an avatar if the Google picture cannot be downloaded", async () => {
    vi.mocked(saveAvatarFromUrl).mockRejectedValue(new Error("Unreachable"));
    const response = await request(app).post("/api/auth/register").send(googleUser);

    expect(response.status).toBe(201);
    expect(response.body.user.avatar).toContain("uploads/avatars/avatar_");
  });

  it("should still create the account if no avatar can be stored", async () => {
    vi.spyOn(avatars, "generateRandomAvatar").mockRejectedValue(new Error("Storage is down"));
    const response = await request(app).post("/api/auth/register").send(registerUser);

    expect(response.status).toBe(201);
    expect(response.body.accessToken).toBeDefined();
  });

  it("should make only the first user an admin", async () => {
    const first = await request(app).post("/api/auth/register").send(registerUser);
    const second = await request(app).post("/api/auth/register").send(googleUser);

    expect(first.body.user.role).toBe("admin");
    expect(second.body.user.role).toBe("user");
  });

  it("should refuse an invalid email", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...registerUser, email: "nope" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.global.errors.invalid_fields");
  });

  it("should return a 400 status error because the password isnt strong enough", async () => {
    const response = await request(app).post("/api/auth/register").send(badPasswordRegisterUser);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.auth.errors.regex");
  });

  it("should return a 400 status error because the passwords do not match", async () => {
    const response = await request(app).post("/api/auth/register").send(badConfirmPasswordRegisterUser);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.auth.errors.password_no_match");
  });

  it("should return a 409 status error because the email is already taken", async () => {
    await User.create(userWithSameUsername);
    const response = await request(app).post("/api/auth/register").send(registerUser);
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("server.auth.errors.email_taken");
  });

  it("should return a 409 status error because the username is already taken", async () => {
    await User.create(userWithSameEmail);
    const response = await request(app).post("/api/auth/register").send(registerUser);
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("server.auth.errors.username_taken");
  });

  it("should return a 422 status error because of missing fields", async () => {
    const response = await request(app).post("/api/auth/register").send(regularUser);
    expect(response.status).toBe(422);
    expect(response.body.error).toBe("server.global.errors.missing_fields");
  });

  it("should return a 500 status error because of an internal error", async () => {
    vitest.spyOn(User, "findOne").mockImplementationOnce(() => {
      throw new Error("Test error");
    });

    const response = await request(app).post("/api/auth/register").send(registerUser);

    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Test error");
  });
});

describe("POST /api/auth/login", () => {
  it("should return a 201 status, create an account and stock the token into the cookies", async () => {
    await request(app).post("/api/auth/register").send(registerUser);
    const response = await request(app).post("/api/auth/login").send({
      username: "user",
      password: "Abcdef1@",
    });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("server.auth.messages.login_success");
    expect(response.body.password).toBe(undefined);
  });

  it("should return a 201 status when logging in with email", async () => {
    await request(app).post("/api/auth/register").send(registerUser);

    const response = await request(app).post("/api/auth/login").send({
      email: "user@gmail.com",
      password: "Abcdef1@",
    });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("server.auth.messages.login_success");
    expect(response.body.password).toBe(undefined);
  });

  it("should return a 201 status when logging in with username", async () => {
    await request(app).post("/api/auth/register").send(registerUser);

    const response = await request(app).post("/api/auth/login").send({
      username: "user",
      password: "Abcdef1@",
    });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("server.auth.messages.login_success");
    expect(response.body.password).toBe(undefined);
  });

  it("should return a 422 error status because one of the fields is missing", async () => {
    const user = new User(regularUser);
    await user.save();
    const response = await request(app).post("/api/auth/login").send({
      username: "test",
    });
    expect(response.status).toBe(422);
    expect(response.body.error).toBe("server.global.errors.missing_fields");
  });
  it("should return a 422 error status because one of the fields is missing", async () => {
    const user = new User(regularUser);
    await user.save();
    const response = await request(app).post("/api/auth/login").send({
      password: "test",
    });
    expect(response.status).toBe(422);
    expect(response.body.error).toBe("server.global.errors.missing_fields");
  });
  it("should return a 400 error status because there is no user with this username", async () => {
    const user = new User(regularUser);
    await user.save();
    const response = await request(app).post("/api/auth/login").send({
      username: "testFALSE",
      password: "Abcdef1@",
    });

    expect(response.status).toBe(400);
    // Same answer as for a wrong password, so that accounts cannot be discovered
    expect(response.body.error).toBe("server.auth.errors.invalid_credentials");
  });
  it("should return a 400 error status because the password is wrong", async () => {
    const user = new User(regularUser);
    await user.save();
    const response = await request(app).post("/api/auth/login").send({
      username: "user",
      password: "Abcdef1@FALSE",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.auth.errors.invalid_credentials");
  });
  it("should return a 500 error status because of an internal error", async () => {
    vitest.spyOn(User, "findOne").mockImplementationOnce(() => {
      throw new Error("Test error");
    });

    const response = await request(app).post("/api/auth/login").send({
      username: "test",
      password: "testPassword",
    });

    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Test error");
  });
});

describe("POST /api/auth/login/google", () => {
  const login = (body: object) => request(app).post("/api/auth/login/google").send(body);

  it("should sign in the user the token belongs to", async () => {
    await User.create({ ...regularUser, email: "google@gmail.com" });
    const response = await login({ idToken: "valid" });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("server.auth.messages.login_success");
    expect(response.body.user.email).toBe("google@gmail.com");
    expect(response.body.user.password).toBe(undefined);
  });

  it("should not accept an email instead of a token", async () => {
    await User.create(regularUser);
    const response = await login({ email: regularUser.email });

    expect(response.status).toBe(422);
    expect(response.body.accessToken).toBe(undefined);
  });

  it("should ignore an email sent next to a valid token", async () => {
    await User.create(regularUser);
    const response = await login({ idToken: "valid", email: regularUser.email });

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("User not found, lets register !");
  });

  it("should refuse an invalid token", async () => {
    const response = await login({ idToken: "forged" });

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("server.auth.errors.google_invalid");
  });

  it("should return a 503 status when Firebase is not configured", async () => {
    vi.mocked(isGoogleAuthConfigured).mockReturnValue(false);
    const response = await login({ idToken: "valid" });

    expect(response.status).toBe(503);
  });

  it("should return a 500 error status because of an internal error", async () => {
    vitest.spyOn(User, "findOne").mockImplementationOnce(() => {
      throw new Error("Test error");
    });
    const response = await login({ idToken: "valid" });

    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Test error");
  });
});

describe("GET /api/auth/logout", () => {
  it("should return a 200 status and clear the cookies", async () => {
    const user = new User(regularUser);
    await user.save();
    const response = await request(app)
      .get("/api/auth/logout")
      .set("Authorization", `Bearer ${generateAccessToken(user._id)}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("server.auth.messages.logout_success");
  });
});

describe("GET /api/auth/me", () => {
  let user;
  beforeEach(async () => {
    user = new User(regularUser);
    await user.save();
  });

  it("should return a 200 status and the connected user infos", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${generateAccessToken(user._id)}`);
    expect(response.status).toBe(200);
  });

  it("should return a 500 status in case of an internal error", async () => {
    vi.spyOn(User, "findById").mockRejectedValueOnce(new Error("Test error"));

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${generateAccessToken(user._id)}`);

    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Test error");
  });
});
