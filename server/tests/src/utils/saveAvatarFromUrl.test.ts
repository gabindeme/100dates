import https from "https";
import { EventEmitter } from "events";
import { PassThrough } from "stream";
import mongoose from "mongoose";
import { describe, expect, it, vi } from "vitest";
import { saveAvatarFromUrl } from "../../../src/utils/saveAvatarFromUrl.js";
import { googlePhotoURL, pngImage } from "../../fixtures/index.js";

const userId = new mongoose.Types.ObjectId();

const mockResponse = (statusCode: number, body: Buffer) =>
  vi.spyOn(https, "get").mockImplementation(((_url: URL, _options: object, callback: (res: unknown) => void) => {
    const response = Object.assign(new PassThrough(), { statusCode });
    process.nextTick(() => {
      callback(response);
      response.end(body);
    });
    return new EventEmitter();
  }) as any);

describe("saveAvatarFromUrl", () => {
  it("should save the image", async () => {
    mockResponse(200, pngImage);
    expect(await saveAvatarFromUrl(googlePhotoURL, userId)).toMatch(/\/uploads\/avatars\/avatar_.*\.webp$/);
  });

  it("should reject an invalid URL", async () => {
    await expect(saveAvatarFromUrl("not-a-url", userId)).rejects.toThrow("Invalid URL");
  });

  it.each([
    "http://169.254.169.254/latest/meta-data",
    "https://localhost/image.png",
    "http://lh3.googleusercontent.com/a",
    "https://googleusercontent.com.evil.test/a",
    "https://evilgoogleusercontent.com/a",
  ])("should never call %s", async (url) => {
    const get = vi.spyOn(https, "get");
    await expect(saveAvatarFromUrl(url, userId)).rejects.toThrow("Avatar host is not allowed");
    expect(get).not.toHaveBeenCalled();
  });

  it("should reject if the status code is not 200", async () => {
    mockResponse(404, Buffer.alloc(0));
    await expect(saveAvatarFromUrl(googlePhotoURL, userId)).rejects.toThrow("status code: 404");
  });

  it("should reject an image that is too large", async () => {
    mockResponse(200, Buffer.alloc(4 * 1024 * 1024));
    await expect(saveAvatarFromUrl(googlePhotoURL, userId)).rejects.toThrow("Image is too large");
  });

  it("should reject content that is not an image", async () => {
    mockResponse(200, Buffer.from("<html></html>"));
    await expect(saveAvatarFromUrl(googlePhotoURL, userId)).rejects.toThrow("invalid_file_type");
  });

  it("should reject if the request fails", async () => {
    vi.spyOn(https, "get").mockImplementation((() => {
      const req = new EventEmitter();
      process.nextTick(() => req.emit("error", new Error("Request failed")));
      return req;
    }) as any);
    await expect(saveAvatarFromUrl(googlePhotoURL, userId)).rejects.toThrow("Request failed");
  });
});
