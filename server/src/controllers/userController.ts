import { Request, Response } from "express";
import { User } from "../models/userModel.js";
import bcrypt from "bcryptjs";
import { userRoles } from "../utils/enums/userRoles.js";
import { createLog } from "./logController.js";
import { generateRandomPassword } from "../utils/generateRandomPassword.js";
import { authTypes } from "../utils/enums/authTypes.js";
import { assignAvatar } from "../utils/assignAvatar.js";
import { getPagination } from "../utils/getPagination.js";
import { logLevels } from "../utils/enums/logLevels.js";
import { Constants } from "../constants/constants.js";
import { deleteFileQuietly } from "../storage/fileStorage.js";
import { forgetUserLinks } from "../utils/couples.js";
import { sendError } from "../middlewares/errorHandler.js";
import { parseBody } from "../validation/parseBody.js";
import {
  adminUpdateUserSchema,
  createUserSchema,
  deleteAccountSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "../validation/schemas.js";

const isValidRole = (role: string): boolean => Object.values<string>(userRoles).includes(role);

/**
 * @function getUsers
 * @description Retrieves all users sorted by creation date.
 * @returns {Object} JSON response with a list of users or error message.
 */
export const getUsers = async (req: Request, res: Response): Promise<void> => {
  const { skip, limit } = getPagination(req.query);

  try {
    const users = await User.find({})
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const count = await User.countDocuments();

    res.status(200).json({ users, count });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function createUser
 * @description Creates a new user with the provided details.
 * @returns {Object} JSON response with user details or error message.
 */
export const createUser = async (req: Request, res: Response): Promise<void> => {
  const userId = req.userId;

  try {
    const { name, forename, email, username, password, role } = parseBody(createUserSchema, req);

    const existingUserByEmail = await User.findOne({ email });
    const existingUserByUsername = await User.findOne({ username });

    if (existingUserByEmail) {
      res.status(409).json({ error: "server.users.errors.email_taken" });
      return;
    }
    if (existingUserByUsername) {
      res.status(409).json({ error: "server.users.errors.username_taken" });
      return;
    }

    if (role && !isValidRole(role)) {
      res.status(400).json({ error: "server.users.errors.invalid_role" });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      email,
      username,
      password: hashedPassword,
      role,
      name,
      forename,
    });

    await assignAvatar(user);
    await user.save();

    const userObj = user.toObject();
    const { password: _password, ...userWithoutPassword } = userObj;

    createLog({
      message: `User '${username}' created successfully`,
      userId: userId,
      level: logLevels.INFO,
    });

    res.status(201).json({ user: userWithoutPassword, message: "server.users.messages.user_created" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function updateUser
 * @description Updates a user's details by ID.
 * @returns {Object} JSON response with updated user details or error message.
 */
export const updateUser = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const isAdmin = req.userRole === userRoles.ADMIN;

  try {
    const { password, role, ...profile } = isAdmin
      ? parseBody(adminUpdateUserSchema, req)
      : { ...parseBody(updateProfileSchema, req), password: undefined, role: undefined };

    if (profile.email && (await User.exists({ email: profile.email, _id: { $ne: id } }))) {
      res.status(409).json({ error: "server.users.errors.email_taken" });
      return;
    }

    if (profile.username && (await User.exists({ username: profile.username, _id: { $ne: id } }))) {
      res.status(409).json({ error: "server.users.errors.username_taken" });
      return;
    }

    if (role && !isValidRole(role)) {
      res.status(400).json({ error: "server.users.errors.invalid_role" });
      return;
    }

    const user = await User.findOneAndUpdate(
      { _id: id },
      {
        ...profile,
        ...(role && { role }),
        ...(password && { password: await bcrypt.hash(password, 10) }),
      },
      { returnDocument: "after" },
    );
    if (!user) {
      res.status(404).json({ error: "server.global.errors.no_such_user" });
      return;
    }

    if (isAdmin) {
      createLog({
        message: `User '${user.username}' updated successfully`,
        userId: req.userId,
        level: logLevels.INFO,
      });
    }

    const { password: _password, ...userWithoutPassword } = user.toObject();

    res.status(200).json({ user: userWithoutPassword, message: "server.users.messages.user_updated" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function deleteUser
 * @description Deletes a user by ID.
 * @returns {Object} JSON response with success message or error message.
 */
export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const user = await User.findOneAndDelete({ _id: id });
    if (!user) {
      res.status(400).json({ error: "server.global.errors.no_such_user" });
      return;
    }

    await forgetUserLinks(user._id);
    await deleteFileQuietly(user.avatar);

    createLog({
      message: `User '${user.username}' deleted successfully`,
      userId: req.userId,
      level: logLevels.INFO,
    });

    res.status(200).json({ user, message: "server.users.messages.user_deleted" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function generateUserPassword
 * @description Generates a random password.
 * @returns {Object} JSON response with generated password.
 */
export const generateUserPassword = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({ message: "pages.admin.users_page.form.password_generated", password: generateRandomPassword() });
};

/**
 * @function updatePassword
 * @description Updates the password of a user by ID.
 * @param {string} req.params.id - The ID of the user whose password is being updated.
 * @param {string} req.body.currentPassword - The user's current password.
 * @param {string} req.body.newPassword - The new password.
 * @param {string} req.body.newPasswordConfirm - Confirmation of the new password.
 * @returns {Object} JSON response with success message or error message.
 */
export const updatePassword = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;

  try {
    const user = await User.findById(id).select("+password");
    if (!user) {
      res.status(400).json({ error: "server.global.errors.no_such_user" });
      return;
    }

    const { currentPassword, newPassword, newPasswordConfirm } = parseBody(updatePasswordSchema, req);

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      res.status(400).json({ error: "server.users.errors.actual_password_incorrect" });
      return;
    }

    if (!Constants.REGEX_PASSWORD.test(newPassword)) {
      res.status(400).json({
        error: "server.users.errors.regex_error",
      });
      return;
    }

    if (newPassword !== newPasswordConfirm) {
      res.status(400).json({ error: "server.users.errors.passwords_do_not_match" });
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ _id: id }, { password: hashedPassword });

    res.status(200).json({ message: "server.users.messages.password_updated" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/**
 * @function deleteAccount
 * @description Deletes a user account by ID after verifying the password.
 * @param {string} req.body.password - The user's password for account deletion.
 * @returns {Object} JSON response with success or error message.
 */
export const deleteAccount = async (req: Request, res: Response): Promise<void> => {
  const userId = req.userId;

  try {
    const { password } = parseBody(deleteAccountSchema, req);

    const user = await User.findById(userId).select("+password");

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(400).json({ error: "server.users.errors.password_incorrect" });
      return;
    }

    await deleteFileQuietly(user.avatar);

    createLog({
      message: `User '${user.username}' deleted their account`,
      userId: userId,
      level: logLevels.INFO,
    });

    await User.findByIdAndDelete(userId);
    await forgetUserLinks(userId);

    res.status(200).json({ message: "server.users.messages.user_deleted" });
  } catch (err: any) {
    sendError(res, err);
  }
};

/** * @function getAuthTypesStat
 * @description Retrieves statistics on the number of users per authentication type.
 * @returns {Object} JSON response with statistics formatted for chart display.
 */
export const getAuthTypesStat = async (req: Request, res: Response): Promise<void> => {
  const validAuthTypes = Object.values(authTypes);

  try {
    const users = await User.find({ auth_type: { $in: validAuthTypes } });

    // Intitialize stats object with valid auth types
    const stats = {};
    validAuthTypes.forEach((type) => {
      stats[type] = 0;
    });

    // Count users per auth type
    users.forEach((user) => {
      stats[user.auth_type]++;
    });

    // Transform stats into chart data format
    const chartData = {
      data: Object.entries(stats).map(([type, count]) => ({
        label: type.charAt(0).toUpperCase() + type.slice(1),
        value: count,
      })),
    };

    res.status(200).json(chartData);
  } catch (err: any) {
    sendError(res, err);
  }
};
