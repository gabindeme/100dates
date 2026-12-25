import { IUser } from "../interfaces/IUser.js";
import { generateRandomAvatar } from "./generateRandomAvatar.js";
import { saveAvatarFromUrl } from "./saveAvatarFromUrl.js";

/**
 * Gives a new user their Google picture if there is one, or a generated avatar.
 * An avatar is never worth losing an account: failures are logged and the user simply has no picture.
 */
export const assignAvatar = async (user: IUser, pictureUrl?: string): Promise<void> => {
  if (pictureUrl) {
    try {
      user.avatar = await saveAvatarFromUrl(pictureUrl, user._id);
      return;
    } catch (err: any) {
      console.error("Failed to download avatar:", err.message);
    }
  }

  try {
    user.avatar = await generateRandomAvatar(user._id);
  } catch (err: any) {
    console.error("Failed to generate avatar:", err.message);
  }
};
