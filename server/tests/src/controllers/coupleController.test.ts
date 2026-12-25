import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../../../src/app.js";
import { seedDefaultCategories } from "../../../src/database/seedCategories.js";
import { IUser } from "../../../src/interfaces/IUser.js";
import { Category } from "../../../src/models/categoryModel.js";
import { Couple } from "../../../src/models/coupleModel.js";
import { Dates } from "../../../src/models/datesModel.js";
import { Invitation } from "../../../src/models/invitationModel.js";
import { User } from "../../../src/models/userModel.js";
import { generateAccessToken } from "../../../src/utils/generateAccessToken.js";
import { pngImage, userWithHashPassword } from "../../fixtures/index.js";

let alice: IUser;
let bob: IUser;
let eve: IUser;

const call = (who: IUser, method: "get" | "post" | "put" | "patch" | "delete", url: string) =>
  request(app)[method](`/api${url}`).set("Authorization", `Bearer ${generateAccessToken(who._id)}`);
const invite = async (who: IUser): Promise<string> => (await call(who, "post", "/couple/invitation")).body.code;
const accept = (who: IUser, code: string) => call(who, "post", `/couple/invitations/${code}/accept`);
const link = async () => expect((await accept(bob, await invite(alice))).status).toBe(201);
const titles = async (who: IUser) => (await call(who, "get", "/dates?sortBy=title&sortOrder=asc")).body.dates.map((date: any) => date.title);

beforeEach(async () => {
  const create = (username: string, role = "user") =>
    User.create({ ...userWithHashPassword, username, forename: username, email: `${username}@gmail.com`, role });
  alice = await create("alice", "admin");
  bob = await create("bob");
  eve = await create("eve");
});

describe("invitations", () => {
  it("should show the inviter to a guest without an account, and nothing private", async () => {
    const response = await request(app).get(`/api/couple/invitations/${await invite(alice)}`);
    expect(response.body).toEqual({ inviter: { forename: "alice", avatar: "" } });
  });

  it("should link both users, once", async () => {
    const code = await invite(alice);
    await invite(bob);
    expect((await accept(bob, code)).status).toBe(201);

    const seenByAlice = (await call(alice, "get", "/couple")).body;
    expect(seenByAlice).toMatchObject({ partner: { forename: "bob" }, invitation: null });
    expect(seenByAlice.partner.email).toBeUndefined();
    expect((await call(bob, "get", "/couple")).body).toMatchObject({ partner: { forename: "alice" }, invitation: null });

    expect((await accept(eve, code)).status).toBe(404);
    expect((await call(alice, "post", "/couple/invitation")).status).toBe(409);
  });

  it("should refuse one's own invitation", async () => {
    expect((await accept(alice, await invite(alice))).body.error).toBe("server.couple.errors.own_invitation");
  });

  it("should refuse replaced, cancelled, expired and unknown invitations", async () => {
    const replaced = await invite(alice);
    const cancelled = await invite(alice);
    await call(alice, "delete", "/couple/invitation");
    const expired = await invite(eve);
    await Invitation.updateOne({ code: expired }, { expiresAt: new Date(Date.now() - 1000) });

    for (const code of [replaced, cancelled, expired, "unknown"]) {
      expect((await accept(bob, code)).status).toBe(404);
    }
    expect((await call(eve, "get", "/couple")).body.invitation).toBeNull();
  });

  it("should not let a linked user accept another invitation", async () => {
    await link();
    expect((await accept(bob, await invite(eve))).status).toBe(409);
  });

  it("should link only one of two guests accepting at the same time", async () => {
    const code = await invite(alice);
    const statuses = (await Promise.all([accept(bob, code), accept(eve, code)])).map((response) => response.status);

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(await Couple.countDocuments()).toBe(1);
    await expect(Couple.create({ members: [alice._id, eve._id] })).rejects.toThrow("E11000");
  });

  it("should require authentication to accept", async () => {
    expect((await request(app).post(`/api/couple/invitations/${await invite(alice)}/accept`)).status).toBe(401);
  });
});

describe("shared data", () => {
  beforeEach(async () => {
    await Dates.create({ userId: alice._id, title: "Alice's", category: "Voyage" });
    await Dates.create({ userId: bob._id, title: "Bob's", category: "Voyage", done: true, date_realised: new Date() });
    await Dates.create({ userId: eve._id, title: "Eve's", category: "Voyage" });
    await Category.create({ userId: alice._id, name: "Voyage", color: "#aaaaaa" });
  });

  it("should give both partners the same dates, and only theirs", async () => {
    expect(await titles(bob)).toEqual(["Bob's"]);
    await link();

    for (const who of [alice, bob]) {
      expect(await titles(who)).toEqual(["Alice's", "Bob's"]);
      expect((await call(who, "get", "/dates/stats")).body).toMatchObject({ total: 2, completed: 1, lastCompleted: { title: "Bob's" } });
      expect((await call(who, "get", "/dates/suggestions")).body.dates).toHaveLength(1);
    }
    expect(await titles(eve)).toEqual(["Eve's"]);
  });

  it("should let each partner edit, complete, illustrate and delete the dates of the other", async () => {
    await link();
    const url = `/dates/${(await Dates.findOne({ title: "Alice's" }))!._id}`;

    expect((await call(eve, "put", url).send({ title: "Hacked" })).status).toBe(404);
    expect((await call(bob, "put", url).send({ title: "Ours" })).body.title).toBe("Ours");
    expect((await call(bob, "patch", `${url}/toggle`).send({ done: true })).body.done).toBe(true);
    expect((await call(bob, "post", `${url}/images`).attach("images", pngImage, "a.png")).status).toBe(200);
    expect((await call(bob, "delete", url)).status).toBe(200);
  });

  it("should merge the categories that have the same name", async () => {
    await seedDefaultCategories();
    await Category.create({ userId: bob._id, name: "Voyage", color: "#bbbbbb" });
    await link();
    const voyages = async (who: IUser) => (await call(who, "get", "/categories")).body.filter((category: any) => category.name === "Voyage");

    expect(await voyages(alice)).toMatchObject([{ color: "#aaaaaa" }]);
    const [voyage] = await voyages(bob);
    expect(voyage.color).toBe("#bbbbbb");
    expect((await call(alice, "get", "/categories")).body).toHaveLength(7);

    await call(bob, "put", `/categories/${voyage._id}`).send({ name: "Week-end" });
    expect(await voyages(alice)).toEqual([]);
    expect(await Dates.countDocuments({ category: "Week-end" })).toBe(2);
    expect(await Dates.countDocuments({ category: "Voyage", userId: eve._id })).toBe(1);

    await call(bob, "delete", `/categories/${voyage._id}`);
    expect((await call(alice, "get", "/categories")).body).toHaveLength(6);
  });

  it("should give everyone their own dates back when they separate", async () => {
    await link();
    expect((await call(bob, "delete", "/couple")).status).toBe(200);

    expect(await titles(alice)).toEqual(["Alice's"]);
    expect(await titles(bob)).toEqual(["Bob's"]);
    // Bob's date uses a category that Alice created
    expect(await Category.findOne({ userId: bob._id, name: "Voyage" })).toMatchObject({ color: "#aaaaaa" });
    expect((await call(alice, "get", "/couple")).body.partner).toBeNull();
    expect((await call(alice, "delete", "/couple")).status).toBe(404);
  });

  it.each([
    ["deletes their account", () => call(bob, "delete", "/users/delete/account").send({ password: "Abcdef1@" })],
    ["is deleted by an admin", () => call(alice, "delete", `/users/${bob._id}`)],
  ])("should free the partner of a user who %s", async (_name, remove) => {
    await link();
    expect((await remove()).status).toBe(200);

    expect(await Couple.countDocuments()).toBe(0);
    expect(await titles(alice)).toEqual(["Alice's"]);
    expect((await call(alice, "post", "/couple/invitation")).status).toBe(201);
  });
});
