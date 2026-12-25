import { describe, it, expect } from "vitest";
import {
  MAX_ATTACHMENT_BYTES,
  sanitizeFilename,
  validateAttachmentUpload,
} from "@/lib/domain/file-validation";

describe("attachment upload validation", () => {
  it("accepts valid PDF, PNG, JPG, and DOCX magic bytes", () => {
    const cases = [
      { filename: "spec.pdf", mimeType: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
      {
        filename: "shot.png",
        mimeType: "image/png",
        bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      },
      { filename: "photo.jpg", mimeType: "image/jpeg", bytes: [0xff, 0xd8, 0xff, 0xe0] },
      {
        filename: "report.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        bytes: [0x50, 0x4b, 0x03, 0x04, 0x14],
      },
    ];

    for (const c of cases) {
      const result = validateAttachmentUpload({
        filename: c.filename,
        mimeType: c.mimeType,
        buffer: Buffer.from(c.bytes),
      });
      expect(result.mimeType).toBe(c.mimeType);
    }
  });

  it("rejects files exceeding 2 MB with 413", () => {
    const oversized = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1, 0x25);
    oversized.set([0x25, 0x50, 0x44, 0x46], 0);

    try {
      validateAttachmentUpload({
        filename: "big.pdf",
        mimeType: "application/pdf",
        buffer: oversized,
      });
      expect.fail("should throw");
    } catch (err) {
      expect(err).toMatchObject({ code: "FILE_TOO_LARGE", status: 413 });
    }
  });

  it("rejects renamed .exe masquerading as .pdf via magic bytes", () => {
    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03]); // MZ
    try {
      validateAttachmentUpload({
        filename: "malware.pdf",
        mimeType: "application/pdf",
        buffer: exeHeader,
      });
      expect.fail("should throw");
    } catch (err) {
      expect(err).toMatchObject({ code: "INVALID_FILE_SIGNATURE", status: 400 });
    }
  });

  it("rejects unsupported extensions like .txt or .svg", () => {
    expect(() =>
      validateAttachmentUpload({
        filename: "note.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("hello"),
      })
    ).toThrow();
    expect(() =>
      validateAttachmentUpload({
        filename: "xss.svg",
        mimeType: "image/svg+xml",
        buffer: Buffer.from("<svg/>"),
      })
    ).toThrow();
  });

  it("sanitizes dangerous path traversal characters in filenames", () => {
    expect(sanitizeFilename("../../evil\"name.pdf")).toBe("evil_name.pdf");
  });
});
