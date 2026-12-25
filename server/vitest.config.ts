import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Four are enough: past that, starting the workers costs more than they save
    maxWorkers: 4,
    minWorkers: 1,
    restoreMocks: true,
    globalSetup: "./vitest.globalSetup.ts",
    setupFiles: "./vitest.setup.ts",
    env: {
      PORT: "3000",
      SECRET_ACCESS_TOKEN: "test-secret",
      CORS_ORIGIN: "http://localhost:5173",
      AUTH_RATE_LIMIT: "100000",
      // Set to empty so that a developer's .env never sends test files to a real bucket
      PUBLIC_URL: "",
      RENDER_EXTERNAL_URL: "",
      MAX_STORAGE_MB: "",
      FIREBASE_PROJECT_ID: "",
      FIREBASE_CLIENT_EMAIL: "",
      FIREBASE_PRIVATE_KEY: "",
      FIREBASE_STORAGE_BUCKET: "",
    },
    coverage: {
      include: ["src/**"],
      exclude: ["src/index.ts", "src/interfaces/**", "src/types/**", "src/scripts/**"],
    },
  },
});
