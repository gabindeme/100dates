import { afterEach, describe, expect, it, vi } from "vitest";
import { AddressInfo } from "net";
import { initServer } from "../src/server.js";
import { connectToDatabase } from "../src/database/connectToDB.js";
import { Category } from "../src/models/categoryModel.js";

vi.mock("../src/database/connectToDB.js", () => ({
  connectToDatabase: vi.fn(),
}));

describe("initServer", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("should connect to the database, seed the default categories and listen", async () => {
    vi.stubEnv("PORT", "0");

    const httpServer = await initServer();
    if (!httpServer.listening) await new Promise((resolve) => httpServer.once("listening", resolve));
    const { port } = httpServer.address() as AddressInfo;
    const response = await fetch(`http://localhost:${port}/api/ping`);
    await new Promise((resolve) => {
      httpServer.close(resolve);
      httpServer.closeAllConnections();
    });

    expect(response.status).toBe(200);
    expect(connectToDatabase).toHaveBeenCalled();
    expect(await Category.countDocuments({ isDefault: true, userId: null })).toBe(6);
  });

  it.each(["PORT", "SECRET_ACCESS_TOKEN"])("should exit if %s is not specified", async (name) => {
    vi.stubEnv(name, "");
    const exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("fake exit");
    });
    const logSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(initServer()).rejects.toThrow("fake exit");

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(name));
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
