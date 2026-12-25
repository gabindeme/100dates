import { Server as SocketIOServer, Socket } from "socket.io";
import http from "http";
import jwt from "jsonwebtoken";
import { corsOptions } from "../configuration/corsOptions.js";
import { User } from "../models/userModel.js";

/**
 * Identifies the user from the access token sent in the handshake.
 */
const authenticateSocket = async (socket: Socket, next: (err?: Error) => void) => {
  try {
    const { id } = jwt.verify(socket.handshake.auth.token, process.env.SECRET_ACCESS_TOKEN as string) as { id: string };
    if (!(await User.exists({ _id: id }))) {
      throw new Error("No such user");
    }
    socket.data.userId = id;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
};

/**
 * Initializes the Socket.IO server, manages user connections, and tracks online users.
 * @param httpServer - The HTTP server to integrate with Socket.IO.
 * @returns The initialized Socket.IO server instance.
 */
export function initSockets(httpServer: http.Server): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: corsOptions,
  });

  // A user has one socket per open tab, and stays online until the last one closes
  const socketsByUser = new Map<string, Set<string>>();
  const broadcastOnlineUsers = () => io.emit("getOnlineUsers", [...socketsByUser.keys()]);

  io.use(authenticateSocket);

  io.on("connection", (socket: Socket) => {
    const userId: string = socket.data.userId;

    const sockets = socketsByUser.get(userId) ?? new Set();
    socketsByUser.set(userId, sockets.add(socket.id));
    broadcastOnlineUsers();

    socket.on("disconnect", () => {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        socketsByUser.delete(userId);
      }
      broadcastOnlineUsers();
    });
  });

  return io;
}
