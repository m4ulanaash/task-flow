import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { del, get, put } from "@vercel/blob";
import { AppError } from "@/lib/api-response";

const UPLOADS_DIR = path.resolve(process.cwd(), "storage", "uploads");

function isBlobStorageEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function resolveSafeUploadPath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  const target = path.resolve(UPLOADS_DIR, safeKey);
  if (!target.startsWith(`${UPLOADS_DIR}${path.sep}`)) {
    throw new AppError("INVALID_STORAGE_KEY", 400, "Storage key tidak valid.");
  }
  return target;
}

function toBlobPathname(storageKey: string): string {
  return `uploads/${path.basename(storageKey)}`;
}

export async function savePrivateFile(
  buffer: Buffer,
  safeExt: string
): Promise<string> {
  const storageKey = `${randomUUID()}${safeExt}`;
  if (isBlobStorageEnabled()) {
    await put(toBlobPathname(storageKey), buffer, {
      access: "private",
      addRandomSuffix: false,
    });
    return storageKey;
  }

  await mkdir(UPLOADS_DIR, { recursive: true });
  await writeFile(resolveSafeUploadPath(storageKey), buffer);
  return storageKey;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  if (isBlobStorageEnabled()) {
    const result = await get(toBlobPathname(storageKey), {
      access: "private",
      useCache: false,
    });
    if (!result || result.statusCode !== 200) {
      throw new AppError(
        "FILE_NOT_FOUND",
        404,
        "File lampiran tidak ditemukan di storage."
      );
    }
    const arrayBuffer = await new Response(result.stream).arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  try {
    return await readFile(resolveSafeUploadPath(storageKey));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new AppError(
        "FILE_NOT_FOUND",
        404,
        "File lampiran tidak ditemukan di storage."
      );
    }
    throw err;
  }
}

export async function deletePrivateFiles(storageKeys: string[]): Promise<void> {
  if (storageKeys.length === 0) return;

  if (isBlobStorageEnabled()) {
    try {
      await del(storageKeys.map(toBlobPathname));
    } catch (err) {
      console.error("[BLOB_CLEANUP_ERROR]", err);
    }
    return;
  }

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
