import { randomUUID } from "crypto";
import sharp from "sharp";
import { HttpError } from "./httpError.js";
import { saveFile, StorageFolder } from "../storage/fileStorage.js";

const ALLOWED_FORMATS = ["jpeg", "png", "gif", "webp"];

const MAX_DIMENSION: Record<StorageFolder, number> = {
  avatars: 512,
  // Fills a phone or laptop screen, while keeping the photos small enough for a free database
  dates: 1600,
};

/**
 * Re-encodes an uploaded image to WebP.
 * The real format is read from the content, not from the MIME type sent by the client, and re-encoding
 * drops anything that is not pixels: scripts, and EXIF metadata such as the GPS position.
 */
export const processImage = async (buffer: Buffer, folder: StorageFolder): Promise<Buffer> => {
  try {
    const { format, pages = 1 } = await sharp(buffer).metadata();
    if (!format || !ALLOWED_FORMATS.includes(format)) {
      throw new Error(`Unsupported format: ${format}`);
    }

    const animated = pages > 1;
    const image = sharp(buffer, { animated });
    // Phone photos rely on the EXIF orientation, which is about to be dropped
    const upright = animated ? image : image.rotate();

    return await upright
      .resize({ width: MAX_DIMENSION[folder], height: MAX_DIMENSION[folder], fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new HttpError(400, "server.upload.errors.invalid_file_type");
  }
};

/** Processes an image, stores it under an unguessable name and returns its public URL. */
export const saveImage = async (buffer: Buffer, prefix: string, folder: StorageFolder): Promise<string> => {
  const image = await processImage(buffer, folder);
  return saveFile(image, `${prefix}_${randomUUID()}.webp`, "image/webp", folder);
};
