import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../src/app.js";
import { StoredFile } from "../../../src/models/storedFileModel.js";
import { deleteFile, saveFile } from "../../../src/storage/fileStorage.js";

const save = (content: string | Buffer, name = "test-file.webp") => saveFile(Buffer.from(content), name, "image/webp", "dates");

afterEach(() => vi.unstubAllEnvs());

describe("database file storage", () => {
  it("should save a file, serve it, then delete it from its URL", async () => {
    const url = await save("content");
    expect(url).toBe("http://localhost:3000/uploads/dates/test-file.webp");

    const served = await request(app).get("/uploads/dates/test-file.webp");
    expect(served.status).toBe(200);
    expect(served.body.toString()).toBe("content");
    expect(served.headers["cache-control"]).toContain("immutable");

    await deleteFile(url);
    expect((await request(app).get("/uploads/dates/test-file.webp")).status).toBe(404);
  });

  it("should use the public address of the server", async () => {
    vi.stubEnv("RENDER_EXTERNAL_URL", "https://api.onrender.com");
    expect(await save("a", "a.webp")).toBe("https://api.onrender.com/uploads/dates/a.webp");
    vi.stubEnv("PUBLIC_URL", "https://api.example.com/");
    expect(await save("b", "b.webp")).toBe("https://api.example.com/uploads/dates/b.webp");
  });

  it("should ignore missing files and foreign URLs", async () => {
    await save("content");
    await deleteFile("http://localhost:3000/uploads/dates/missing.webp");
    await deleteFile("https://lh3.googleusercontent.com/a/photo");
    await deleteFile("");
    expect(await StoredFile.countDocuments()).toBe(1);
  });

  it("should refuse a file that no longer fits, until space is freed", async () => {
    vi.stubEnv("MAX_STORAGE_MB", "1");
    const url = await save(Buffer.alloc(700 * 1024), "a.webp");
    await expect(save(Buffer.alloc(700 * 1024), "b.webp")).rejects.toMatchObject({ status: 507, message: "server.upload.errors.storage_full" });
    expect(await StoredFile.countDocuments()).toBe(1);

    await deleteFile(url);
    await expect(save(Buffer.alloc(700 * 1024), "b.webp")).resolves.toContain("b.webp");
  });
});
