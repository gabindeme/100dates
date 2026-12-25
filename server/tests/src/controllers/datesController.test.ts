import path from "path";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../../../src/app.js";
import { Dates } from "../../../src/models/datesModel.js";
import { User } from "../../../src/models/userModel.js";
import { IUser } from "../../../src/interfaces/IUser.js";
import { StoredFile } from "../../../src/models/storedFileModel.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";
import { adminUser, pngImage, regularUser } from "../../fixtures/index.js";

let user: IUser;
let other: IUser;

const as = (who: IUser) => {
  const auth = `Bearer ${generateAccessToken(who._id)}`;
  return {
    get: (url: string) => request(app).get(url).set("Authorization", auth),
    post: (url: string) => request(app).post(url).set("Authorization", auth),
    put: (url: string) => request(app).put(url).set("Authorization", auth),
    patch: (url: string) => request(app).patch(url).set("Authorization", auth),
    delete: (url: string) => request(app).delete(url).set("Authorization", auth),
  };
};
const createDate = (who: IUser, fields: object = {}) => Dates.create({ userId: who._id, title: "Picnic", category: "Romantique", ...fields });
const titles = (response: request.Response) => response.body.dates.map((date: { title: string }) => date.title);

beforeEach(async () => {
  user = await User.create(regularUser);
  // An admin on purpose: even they must not see the dates of others
  other = await User.create(adminUser);
});

describe("GET /api/dates", () => {
  it("should require authentication", async () => {
    expect((await request(app).get("/api/dates")).status).toBe(401);
  });

  it("should only return the dates of the user", async () => {
    await createDate(user, { title: "Mine" });
    await createDate(other, { title: "Theirs" });
    const response = await as(user).get("/api/dates");

    expect(titles(response)).toEqual(["Mine"]);
    expect(response.body).toMatchObject({ count: 1, total: 1 });
  });

  it("should filter, search and count", async () => {
    await createDate(user, { title: "Zoo", done: true });
    await createDate(user, { title: "Cinema (outdoor)", category: "Culture" });
    await createDate(user, { title: "Opera", category: "Culture", notes: "Book the ZOO tickets" });

    expect(titles(await as(user).get("/api/dates?search=zoo&sortBy=title&sortOrder=asc"))).toEqual(["Opera", "Zoo"]);
    expect(titles(await as(user).get("/api/dates?search=(out"))).toEqual(["Cinema (outdoor)"]);
    expect(titles(await as(user).get("/api/dates?done=true"))).toEqual(["Zoo"]);

    const response = await as(user).get("/api/dates?category=Culture&size=1");
    expect(response.body.dates).toHaveLength(1);
    expect(response.body).toMatchObject({ count: 2, total: 3 });
  });

  it("should sort titles like a dictionary, page after page", async () => {
    for (const title of ["zoo", "Été", "Fête", "apéro", "Bowling"]) await createDate(user, { title });
    const page = (number: number) => as(user).get(`/api/dates?sortBy=title&sortOrder=asc&size=2&page=${number}`);

    expect([...titles(await page(0)), ...titles(await page(1)), ...titles(await page(2))]).toEqual(["apéro", "Bowling", "Été", "Fête", "zoo"]);
  });

  it("should survive absurd pagination values", async () => {
    await createDate(user);
    const response = await as(user).get("/api/dates?size=-5&page=abc");
    expect(response.status).toBe(200);
    expect(response.body.dates).toHaveLength(1);
  });
});

describe("GET /api/dates/stats and /suggestions", () => {
  it("should count beyond one page and return the last completed date", async () => {
    await Dates.insertMany(Array.from({ length: 120 }, (_, i) => ({ userId: user._id, title: `Idea ${i}`, category: "Sport" })));
    await createDate(user, { title: "Older", done: true, date_realised: new Date("2025-01-01") });
    await createDate(user, { title: "Latest", done: true, date_realised: new Date("2025-06-01") });
    await createDate(other, { title: "Theirs", done: true, date_realised: new Date("2025-12-01") });
    const { body } = await as(user).get("/api/dates/stats");

    expect(body).toMatchObject({ total: 122, completed: 2, pending: 120 });
    expect(body.lastCompleted.title).toBe("Latest");
  });

  it("should suggest up to three dates of the user that are still to do", async () => {
    for (let i = 0; i < 5; i++) await createDate(user, { title: "To do" });
    await createDate(user, { title: "Done", done: true });
    await createDate(other, { title: "Theirs" });

    expect(titles(await as(user).get("/api/dates/suggestions"))).toEqual(["To do", "To do", "To do"]);
  });
});

describe("POST /api/dates", () => {
  it("should create a date for the user, whatever the body says", async () => {
    const response = await as(user)
      .post("/api/dates")
      .send({ title: " Picnic ", category: "Romantique", userId: other._id, done: true, images: ["https://evil.test/a.png"] });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ title: "Picnic", userId: user._id.toString(), done: false, images: [] });
  });

  it("should require a title and a category", async () => {
    const response = await as(user).post("/api/dates").send({ title: "  ", category: "Sport" });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("server.global.errors.missing_fields");
  });
});

describe("PUT /api/dates/:id", () => {
  it("should only update the editable fields", async () => {
    const date = await createDate(user, { notes: "Before" });
    const response = await as(user)
      .put(`/api/dates/${date._id}`)
      .send({ title: "New", notes: "", userId: other._id, images: ["https://evil.test/a.png"], done: true });

    expect(response.status).toBe(200);
    const updated = await Dates.findById(date._id).lean();
    expect(updated).toMatchObject({ title: "New", notes: "", category: "Romantique", userId: user._id, images: [], done: false });
  });
});

describe("PATCH /api/dates/:id/toggle", () => {
  it("should complete a date, then undo it", async () => {
    const date = await createDate(user);
    const done = await as(user).patch(`/api/dates/${date._id}/toggle`).send({ done: true, date_realised: "2025-02-14" });
    expect(done.body).toMatchObject({ done: true, date_realised: "2025-02-14T00:00:00.000Z" });

    const undone = await as(user).patch(`/api/dates/${date._id}/toggle`).send({ done: false });
    expect(undone.body).toMatchObject({ done: false, date_realised: null });
  });

  it("should refuse an invalid date", async () => {
    const date = await createDate(user);
    const response = await as(user).patch(`/api/dates/${date._id}/toggle`).send({ done: true, date_realised: "someday" });
    expect(response.status).toBe(400);
  });
});

describe("images of a date", () => {
  const isStored = async (url: string) => (await StoredFile.exists({ path: `dates/${path.basename(url)}` })) !== null;

  it("should add images, then delete one of them only", async () => {
    const date = await createDate(user);
    const uploaded = await as(user)
      .post(`/api/dates/${date._id}/images`)
      .attach("images", pngImage, "a.png")
      .attach("images", pngImage, "b.png");
    expect(uploaded.status).toBe(200);
    const [first, second] = uploaded.body.images;

    // Every name contains "date_": a partial match used to delete all the images
    expect((await as(user).delete(`/api/dates/${date._id}/images/date_`)).status).toBe(404);

    const response = await as(user).delete(`/api/dates/${date._id}/images/${path.basename(first)}`);
    expect(response.body.images).toEqual([second]);
    expect(await isStored(first)).toBe(false);
    expect(await isStored(second)).toBe(true);

    await as(user).delete(`/api/dates/${date._id}`);
    expect(await isStored(second)).toBe(false);
  });

  it("should keep nothing if one of the images is invalid", async () => {
    const date = await createDate(user);
    const response = await as(user)
      .post(`/api/dates/${date._id}/images`)
      .attach("images", pngImage, "a.png")
      .attach("images", Buffer.from("nope"), "b.png");

    expect(response.status).toBe(400);
    expect((await Dates.findById(date._id))?.images).toEqual([]);
    expect(await StoredFile.countDocuments()).toBe(0);
  });

  it("should answer in JSON to a wrong type and to too many images", async () => {
    const date = await createDate(user, { images: ["1", "2", "3", "4"] });
    const wrongType = await as(user).post(`/api/dates/${date._id}/images`).attach("images", Buffer.from("text"), "a.txt");
    expect(wrongType.body.error).toBe("server.upload.errors.invalid_file_type");

    const tooMany = await as(user)
      .post(`/api/dates/${date._id}/images`)
      .attach("images", pngImage, "a.png")
      .attach("images", pngImage, "b.png");
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error).toBe("server.upload.errors.max_images");
  });
});

describe("dates of another user", () => {
  it("should be out of reach", async () => {
    const date = await createDate(other);
    const url = `/api/dates/${date._id}`;
    const responses = await Promise.all([
      as(user).put(url).send({ title: "Hacked" }),
      as(user).patch(`${url}/toggle`).send({ done: true }),
      as(user).delete(url),
      as(user).post(`${url}/images`).attach("images", pngImage, "a.png"),
      as(user).delete(`${url}/images/a.webp`),
    ]);

    expect(responses.map((response) => response.status)).toEqual([404, 404, 404, 404, 404]);
    expect(await Dates.findById(date._id).lean()).toMatchObject({ title: "Picnic", done: false });
  });

  it("should return a 404 status for an id that cannot exist", async () => {
    expect((await as(user).delete("/api/dates/nope")).status).toBe(404);
  });
});
