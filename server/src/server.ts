import { createServer } from "http";
import { app } from "./app.js";
import { connectToDatabase } from "./database/connectToDB.js";
import { migrateSharedCategories, seedDefaultCategories } from "./database/seedCategories.js";
import { initSockets } from "./sockets/socket.js";

/**
 * Stops the process with a clear message when a required environment variable is missing.
 */
function requireEnv(name: string, description: string) {
  if (!process.env[name]) {
    console.error(`Please specify ${description} with the environment variable ${name} in the .env file.`);
    process.exit(1);
  }
}

/**
 * Connects to the database, prepares its content, then starts the HTTP and WebSocket servers.
 */
export async function initServer() {
  requireEnv("PORT", "the port number for the HTTP server");
  requireEnv("SECRET_ACCESS_TOKEN", "the secret used to sign the access tokens");

  await connectToDatabase();
  await migrateSharedCategories();
  await seedDefaultCategories();

  const httpServer = createServer(app);
  initSockets(httpServer);

  httpServer.listen(process.env.PORT, () => {
    console.log("Server listening on port", process.env.PORT, "🚀");
  });

  return httpServer;
}
