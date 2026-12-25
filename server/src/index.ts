import { initServer } from "./server.js";

initServer().catch((err) => {
  console.error("The server could not start:", err);
  process.exit(1);
});
