import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { app } from "../../../src/app.js";
import { createAuthLimiter } from "../../../src/middlewares/authLimiter.js";
import { errorHandler } from "../../../src/middlewares/errorHandler.js";

describe("errorHandler", () => {
  it("should answer in JSON to a malformed body", async () => {
    const response = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{oops");
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.global.errors.invalid_fields");
  });

  it("should not reveal the details of an unexpected error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failingApp = express();
    failingApp.get("/", () => {
      throw new Error("secret detail");
    });
    failingApp.use(errorHandler);

    const response = await request(failingApp).get("/");
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "server.global.errors.internal" });
  });
});

describe("authLimiter", () => {
  it("should block an address after too many attempts", async () => {
    const limitedApp = express();
    limitedApp.post("/", createAuthLimiter(2), (_req, res) => void res.sendStatus(204));

    expect((await request(limitedApp).post("/")).status).toBe(204);
    expect((await request(limitedApp).post("/")).status).toBe(204);
    const response = await request(limitedApp).post("/");
    expect(response.status).toBe(429);
    expect(response.body.error).toBe("server.auth.errors.too_many_attempts");
  });
});
