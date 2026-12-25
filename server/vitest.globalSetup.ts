import { MongoMemoryServer } from "mongodb-memory-server";

/** Starts a throwaway MongoDB for the whole run, so that tests never touch a real database. */
export default async function setup() {
  const mongo = await MongoMemoryServer.create();
  process.env.MONG_URI_TEST = mongo.getUri();

  return async () => {
    await mongo.stop();
  };
}
