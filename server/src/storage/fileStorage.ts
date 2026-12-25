import { storageBucket } from "../configuration/firebaseConfig.js";
import { StoredFile } from "../models/storedFileModel.js";
import { HttpError } from "../utils/httpError.js";

export type StorageFolder = "avatars" | "dates";

const URL_MARKER = "/uploads/";

// Render provides the public address of the server by itself
const publicServerUrl = (): string =>
  (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT}`).replace(/\/+$/, "");

/** Leaves room for the dates: on a full database, nothing could be written any more. */
const assertEnoughSpace = async (size: number): Promise<void> => {
  const maxSize = (Number(process.env.MAX_STORAGE_MB) || 400) * 1024 * 1024;
  const [usage] = await StoredFile.aggregate([{ $match: { size: { $gte: 0 } } }, { $group: { _id: null, total: { $sum: "$size" } } }]);
  if ((usage?.total ?? 0) + size > maxSize) {
    throw new HttpError(507, "server.upload.errors.storage_full");
  }
};

/**
 * Saves a file in the database, or in Firebase Storage when a bucket is configured.
 * @returns The public URL of the file.
 */
export const saveFile = async (buffer: Buffer, filename: string, mimetype: string, folder: StorageFolder): Promise<string> => {
  const path = `${folder}/${filename}`;

  if (storageBucket) {
    const file = storageBucket.file(path);
    await file.save(buffer, { metadata: { contentType: mimetype } });
    await file.makePublic();
    return `https://storage.googleapis.com/${storageBucket.name}/${path}`;
  }

  await assertEnoughSpace(buffer.length);
  await StoredFile.create({ path, contentType: mimetype, size: buffer.length, data: buffer });
  return `${publicServerUrl()}${URL_MARKER}${path}`;
};

/**
 * Deletes a file previously returned by saveFile. URLs that do not belong to our storage are ignored,
 * and so are files that no longer exist.
 */
export const deleteFile = async (fileUrl: string): Promise<void> => {
  if (!fileUrl) return;

  if (storageBucket) {
    const prefix = `https://storage.googleapis.com/${storageBucket.name}/`;
    if (fileUrl.startsWith(prefix)) {
      await storageBucket.file(fileUrl.slice(prefix.length)).delete({ ignoreNotFound: true });
    }
    return;
  }

  const index = fileUrl.indexOf(URL_MARKER);
  if (index === -1) return;
  await StoredFile.deleteOne({ path: fileUrl.slice(index + URL_MARKER.length) });
};

/** Same as deleteFile, but a storage failure is logged instead of failing the request. */
export const deleteFileQuietly = async (fileUrl: string): Promise<void> => {
  try {
    await deleteFile(fileUrl);
  } catch (err: any) {
    console.error("Could not delete a stored file:", err.message);
  }
};
