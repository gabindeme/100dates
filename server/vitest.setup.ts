import mongoose from "mongoose";
import { beforeAll, afterAll, beforeEach } from "vitest";

// Test files run in parallel: each worker gets its own database.

beforeAll(async () => {
  await mongoose.connect(process.env.MONG_URI_TEST as string, { dbName: `100dates-test-${process.env.VITEST_POOL_ID}` });
  // Unique indexes are part of the behaviour under test
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
});
