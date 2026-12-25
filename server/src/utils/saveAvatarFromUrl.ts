import https from "https";
import mongoose from "mongoose";
import { Constants } from "../constants/constants.js";
import { saveImage } from "./processImage.js";

const isGooglePhotoUrl = (url: URL): boolean => url.protocol === "https:" && url.hostname.endsWith(".googleusercontent.com");

const download = (url: URL): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const request = https.get(url, { timeout: 5000 }, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Failed to get image, status code: ${response.statusCode}`));
        return;
      }

      const chunks: Buffer[] = [];
      let size = 0;

      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > Constants.AVATAR_MAX_SIZE) {
          response.destroy();
          reject(new Error("Image is too large"));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => resolve(Buffer.concat(chunks)));
      response.on("error", reject);
    });

    request.on("timeout", () => request.destroy(new Error("Image download timed out")));
    request.on("error", reject);
  });

/**
 * Copies a Google profile picture into our storage.
 * Only Google's image servers are allowed, so that the server cannot be made to call arbitrary addresses.
 * @returns The public URL of the saved avatar.
 */
export const saveAvatarFromUrl = async (photoURL: string, userId: mongoose.Types.ObjectId): Promise<string> => {
  if (!URL.canParse(photoURL)) {
    throw new Error("Invalid URL");
  }

  const url = new URL(photoURL);
  if (!isGooglePhotoUrl(url)) {
    throw new Error("Avatar host is not allowed");
  }

  return saveImage(await download(url), `avatar_${userId}`, "avatars");
};
