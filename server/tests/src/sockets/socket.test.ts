import { createServer, Server } from "http";
import { AddressInfo } from "net";
import { io as connect, Socket } from "socket.io-client";
import { Server as SocketIOServer } from "socket.io";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initSockets } from "../../../src/sockets/socket";
import { User } from "../../../src/models/userModel";
import { generateAccessToken } from "../../../src/utils/generateAccessToken";
import { regularUser } from "../../fixtures/index.js";

describe("Socket Server", () => {
  let io: SocketIOServer;
  let url: string;
  let clients: Socket[];

  const open = (options: object): Socket => {
    const client = connect(url, { transports: ["websocket"], forceNew: true, reconnection: false, ...options });
    clients.push(client);
    return client;
  };
  const next = (client: Socket, event: string) => new Promise<any>((resolve) => client.once(event, resolve));

  beforeEach(async () => {
    clients = [];
    const httpServer: Server = createServer();
    io = initSockets(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    clients.forEach((client) => client.disconnect());
    await io.close();
  });

  it("should identify the user from the token and list them online", async () => {
    const user = await User.create(regularUser);
    const client = open({ auth: { token: generateAccessToken(user._id) } });

    expect(await next(client, "getOnlineUsers")).toEqual([user._id.toString()]);
  });

  it.each([
    ["no token", { query: { userId: "someone" } }],
    ["an invalid token", { auth: { token: "invalid" } }],
  ])("should refuse a connection with %s", async (_name, options) => {
    const error = await next(open(options), "connect_error");
    expect(error.message).toBe("Unauthorized");
  });

  it("should keep a user online until their last tab is closed", async () => {
    const user = await User.create(regularUser);
    const auth = { token: generateAccessToken(user._id) };
    const first = open({ auth });
    await next(first, "getOnlineUsers");
    const second = open({ auth });
    await next(second, "getOnlineUsers");

    const update = next(second, "getOnlineUsers");
    first.disconnect();
    expect(await update).toEqual([user._id.toString()]);
  });
});
