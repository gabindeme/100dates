import express, { Application } from "express";

import "dotenv/config";
import cors from "cors";
import helmet from "helmet";
import { corsOptions } from "./configuration/corsOptions.js";
import { router } from "./routes/router.js";
import { errorHandler } from "./middlewares/errorHandler.js";

// Create the Express application instance
export const app: Application = express();

// Number of reverse proxies in front of the server. Without it, every visitor shares the IP of the proxy,
// and therefore the same rate limit.
app.set("trust proxy", Number(process.env.TRUST_PROXY) || 0);

// The client is served from another origin and displays the files of /uploads
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// Enable CORS with predefined options - must be first to handle preflight requests
app.use(cors(corsOptions));

// Global middleware
app.use(express.json()); // Parse incoming JSON payloads
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded payloads

// Log each incoming request (method and path) while developing
if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
  app.use((req, res, next) => {
    console.log(req.method, req.path);
    next();
  });
}

// Register main application routes
app.use(router);

// Must stay last
app.use(errorHandler);
