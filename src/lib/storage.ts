import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { AppError } from "@/lib/api-response";

const UPLOADS_DIR = path.resolve(process.cwd(), "storage", "uploads");

function resolveSafeUploadPath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  const target = path.resolve(UPLOADS_DIR, safeKey);
  if (!target.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
    throw new AppError("INVALID_STORAGE_KEY", 400, "Storage key tidak valid.");
  }
  return target;
}

export async function savePrivateFile(
  buffer: Buffer,
  safeExt: string
): Promise<string> {
  await mkdir(UPLOADS_DIR, { recursive: true });
  const storageKey = `${randomUUID()}${safeExt}`;
  await writeFile(resolveSafeUploadPath(storageKey), buffer);
  return storageKey;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  try {
    return await readFile(resolveSafeUploadPath(storageKey));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new AppError("FILE_NOT_FOUND", 404, "File lampiran tidak ditemukan di storage.");
    }
    throw err;
  }
}

export async function deletePrivateFiles(storageKeys: string[]): Promise<void> {
  await Promise.all(
    storageKeys.map(async (key) => {
      try {
        await unlink(resolveSafeUploadPath(key));
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
          console.error(`[STORAGE_CLEANUP_ERROR] ${key}`, err);
        }
      }
    })
  );
}
