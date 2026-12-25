import { requireProjectAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, handleApiError } from "@/lib/api-response";
import { readPrivateFile } from "@/lib/storage";
import { sanitizeFilename } from "@/lib/domain/file-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const attachment = await prisma.attachment.findUnique({
      where: { id },
      include: { task: { select: { projectId: true } } },
    });
    if (!attachment) {
      throw new AppError("NOT_FOUND", 404, "Lampiran tidak ditemukan.");
    }

    await requireProjectAccess(attachment.task.projectId);
    const buffer = await readPrivateFile(attachment.storageKey);
    const safeName = sanitizeFilename(attachment.originalName);

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
