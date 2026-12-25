import { Request, Response } from "express";
import { User } from "../models/userModel.js";
import { authTypes } from "../utils/enums/authTypes.js";
import { userRoles } from "../utils/enums/userRoles.js";
import { logLevels } from "../utils/enums/logLevels.js";
import { generateAccessToken } from "../utils/generateAccessToken.js";
import { Constants } from "../constants/constants.js";
import { createLog } from "./logController.js";
import { assignAvatar } from "../utils/assignAvatar.js";
import { HttpError } from "../utils/httpError.js";
import { sendError } from "../middlewares/errorHandler.js";
import { parseBody } from "../validation/parseBody.js";
import { googleLoginSchema, googleRegisterSchema, loginSchema, registerSchema } from "../validation/schemas.js";
import { GoogleIdentity, isGoogleAuthConfigured, verifyGoogleIdToken } from "../configuration/firebaseConfig.js";
import bcrypt from "bcryptjs";

// Compared against when the user does not exist, so that both failures take the same time
const DUMMY_HASH = bcrypt.hashSync("unused-password", 10);

const getGoogleIdentity = async (idToken: string): Promise<GoogleIdentity> => {
  if (!isGoogleAuthConfigured()) {
    throw new HttpError(503, "server.auth.errors.google_unavailable");
  }

  try {
    return await verifyGoogleIdToken(idToken);
  } catch (err: any) {
    console.error("Google token rejected:", err.message);
    throw new HttpError(401, "server.auth.errors.google_invalid");
  }
};

/**
 * Registers a new user. When an `idToken` is sent, the account is a Google one
 * and its email and picture are those of the verified token.
 */
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const isGoogle = Boolean(req.body?.idToken);
    let email: string;
    let picture: string | undefined;
    const { name, forename, username, password, confirmPassword, ...credentials } = isGoogle
      ? parseBody(googleRegisterSchema, req, 422)
      : parseBody(registerSchema, req, 422);

    if (!Constants.REGEX_PASSWORD.test(password)) {
      res.status(400).json({ error: "server.auth.errors.regex" });
      return;
    }

    if (password !== confirmPassword) {
      res.status(400).json({ error: "server.auth.errors.password_no_match" });
      return;
    }

    if ("idToken" in credentials) {
      ({ email, picture } = await getGoogleIdentity(credentials.idToken));
    } else {
      email = credentials.email;
    }

    const existingEmailUser = await User.findOne({ email });
    if (existingEmailUser) {
      res.status(409).json({ error: "server.auth.errors.email_taken" });
      return;
    }

    const existingUsernameUser = await User.findOne({ username });
    if (existingUsernameUser) {
      res.status(409).json({ error: "server.auth.errors.username_taken" });
      return;
    }

    const user = await User.create({
      email,
      username,
      password: await bcrypt.hash(password, 10),
      name,
      forename,
      auth_type: isGoogle ? authTypes.GOOGLE : authTypes.LOCAL,
    });

    const userCount = await User.countDocuments();
    if (userCount === 1) {
      user.role = userRoles.ADMIN;
    }

    await assignAvatar(user, picture);
    await user.save();

    const accessToken = generateAccessToken(user._id);

    createLog({
      message: `New user ${user.username} registered successfully`,
      userId: user._id,
      level: logLevels.INFO,
    });

    const { password: _password, ...userWithoutPassword } = user.toObject();

    res.status(201).json({ user: userWithoutPassword, message: "server.auth.messages.register_success", accessToken });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * Logs in a user.
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password, email } = parseBody(loginSchema, req, 422);

    if (!username && !email) {
      res.status(422).json({ error: "server.global.errors.missing_fields" });
      return;
    }

    const user = await User.findOne({
      $or: [...(username ? [{ username }] : []), ...(email ? [{ email }] : [])],
    }).select("+password");

    const isMatch = await bcrypt.compare(password, user?.password || DUMMY_HASH);
    if (!user || !isMatch) {
      if (user) {
        createLog({
          message: `Invalid credentials while trying to login`,
          userId: user._id,
          level: logLevels.ERROR,
        });
      }
      // Same answer in both cases, so that nobody can find out which accounts exist
      res.status(400).json({ error: "server.auth.errors.invalid_credentials" });
      return;
    }

    const accessToken = generateAccessToken(user._id);

    const { password: _password, ...userWithoutPassword } = user.toObject();

    res.status(201).json({ user: userWithoutPassword, message: "server.auth.messages.login_success", accessToken });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * Logs out a user. Tokens are stateless: the client is the one that forgets it.
 */
export const logout = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({ message: "server.auth.messages.logout_success" });
};

/**
 * Retrieves the currently connected user's details.
 */
export const getConnectedUser = async (req: Request, res: Response): Promise<void> => {
  const id = req.userId;

  try {
    const user = await User.findById(id);
    res.status(200).json(user);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Signs in a user with the Firebase ID token obtained from the Google popup.
 */
export const signInWithGoogle = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken } = parseBody(googleLoginSchema, req, 422);
    const { email } = await getGoogleIdentity(idToken);

    const user = await User.findOne({ email });
    if (!user) {
      res.status(404).json({ error: "User not found, lets register !" });
      return;
    }

    const accessToken = generateAccessToken(user._id);

    res.status(201).json({ user, message: "server.auth.messages.login_success", accessToken });
  } catch (err: any) {
    sendError(res, err);
  }
};
