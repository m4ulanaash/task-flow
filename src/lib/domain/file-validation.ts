import path from "path";
import { AppError } from "@/lib/api-response";

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

interface AllowedFileSpec {
  mimeType: string;
  magicBytes: number[];
}

const ALLOWED_EXTENSIONS: Record<string, AllowedFileSpec> = {
  ".pdf": { mimeType: "application/pdf", magicBytes: [0x25, 0x50, 0x44, 0x46] },
  ".png": {
    mimeType: "image/png",
    magicBytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  ".jpg": { mimeType: "image/jpeg", magicBytes: [0xff, 0xd8, 0xff] },
  ".jpeg": { mimeType: "image/jpeg", magicBytes: [0xff, 0xd8, 0xff] },
  ".docx": {
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    magicBytes: [0x50, 0x4b, 0x03, 0x04],
  },
};

export interface ValidatedAttachment {
  originalName: string;
  safeExt: string;
  mimeType: string;
  sizeBytes: number;
}

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[\r\n"\\/:*?<>|]/g, "_").trim();
  return base || "attachment";
}

function hasMagicBytes(buffer: Buffer, signature: number[]): boolean {
  if (buffer.length < signature.length) return false;
  return signature.every((byte, idx) => buffer[idx] === byte);
}

export function validateAttachmentUpload(input: {
  filename: string;
  mimeType: string;
  buffer: Buffer;
}): ValidatedAttachment {
  const { filename, mimeType, buffer } = input;

  if (buffer.length === 0) {
    throw new AppError("EMPTY_FILE", 400, "File lampiran tidak boleh kosong.");
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new AppError(
      "FILE_TOO_LARGE",
      413,
      "Ukuran file maksimal 2 MB."
    );
  }

  const ext = path.extname(filename).toLowerCase();
  const spec = ALLOWED_EXTENSIONS[ext];
  if (!spec || mimeType.toLowerCase() !== spec.mimeType) {
    throw new AppError(
      "INVALID_FILE_TYPE",
      400,
      "Tipe file harus PDF, PNG, JPG/JPEG, atau DOCX."
    );
  }

  if (!hasMagicBytes(buffer, spec.magicBytes)) {
    throw new AppError(
      "INVALID_FILE_SIGNATURE",
      400,
      "Konten file tidak sesuai dengan ekstensi/tipe yang diizinkan."
    );
  }

  return {
    originalName: sanitizeFilename(filename),
    safeExt: ext,
    mimeType: spec.mimeType,
    sizeBytes: buffer.length,
  };
}
