import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../../../src/app.js";
import { seedDefaultCategories } from "../../../src/database/seedCategories.js";
import { STARTER_IDEAS } from "../../../src/database/starterIdeas.js";
import { IUser } from "../../../src/interfaces/IUser.js";
import { Category } from "../../../src/models/categoryModel.js";
import { Couple } from "../../../src/models/coupleModel.js";
import { Dates } from "../../../src/models/datesModel.js";
import { User } from "../../../src/models/userModel.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";
import { userWithHashPassword } from "../../fixtures/index.js";

let user: IUser;
const call = (method: "get" | "post" | "put" | "delete", url: string) =>
  request(app)[method](`/api/dates${url}`).set("Authorization", `Bearer ${generateAccessToken(user._id)}`);

beforeEach(async () => {
  user = await User.create(userWithHashPassword);
});

describe("starter ideas", () => {
  it("should be 100 different ideas, in the default categories", async () => {
    await seedDefaultCategories();
    expect(new Set(Object.values(STARTER_IDEAS).flat()).size).toBe(100);
    expect(Object.values(STARTER_IDEAS).flat()).toHaveLength(100);
    expect(Object.keys(STARTER_IDEAS).sort()).toEqual((await Category.distinct("name")).sort());
  });

  it("should leave a new account empty until the user asks for them", async () => {
    expect((await call("get", "/stats")).body.total).toBe(0);

    const response = await call("post", "/starter");
    expect(response.status).toBe(201);
    expect(response.body.added).toBe(100);
    expect((await call("get", "/stats")).body).toMatchObject({ total: 100, completed: 0 });
  });

  it("should let the user edit, delete and add to them", async () => {
    await call("post", "/starter");
    const [first, second] = (await call("get", "")).body.dates;

    expect((await call("put", `/${first._id}`).send({ title: "La mienne" })).body.title).toBe("La mienne");
    expect((await call("delete", `/${second._id}`)).status).toBe(200);
    expect((await call("post", "").send({ title: "Une autre", category: "Sport" })).status).toBe(201);
    expect((await call("get", "/stats")).body.total).toBe(100);
  });

  it("should not duplicate the ideas that the user or their partner already has", async () => {
    const partner = await User.create({ ...userWithHashPassword, username: "partner", email: "partner@gmail.com" });
    await Couple.create({ members: [user._id, partner._id] });
    await Dates.create({ userId: partner._id, title: "Patinoire", category: "Sport" });

    expect((await call("post", "/starter")).body.added).toBe(99);
    expect((await call("post", "/starter")).body.added).toBe(0);
  });

  it("should require authentication", async () => {
    expect((await request(app).post("/api/dates/starter")).status).toBe(401);
  });
});
