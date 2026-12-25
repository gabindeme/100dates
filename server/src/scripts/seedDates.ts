import "dotenv/config";
import mongoose from "mongoose";
import { connectToDatabase } from "../database/connectToDB.js";
import { addStarterIdeas } from "../database/starterIdeas.js";
import { User } from "../models/userModel.js";

/** Adds the starter ideas to an account, skipping those it already has. Usage: pnpm seed <email> */
const seedDates = async (email: string | undefined): Promise<void> => {
  if (!email) {
    throw new Error("Usage: pnpm seed <email>");
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    throw new Error(`No account uses the email ${email}`);
  }

  console.log(`${await addStarterIdeas(user._id)} ideas added to ${user.username}`);
};

await connectToDatabase();
try {
  await seedDates(process.argv[2]);
} catch (err: any) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
