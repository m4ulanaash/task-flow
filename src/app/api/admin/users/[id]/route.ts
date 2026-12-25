import { assertNotSelfAdminAction, requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { deletePrivateFiles } from "@/lib/storage";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const currentAdmin = await requireAdmin();
    assertNotSelfAdminAction(currentAdmin.id, id);

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Pengguna tidak ditemukan.");
    }

    const attachments = await prisma.attachment.findMany({
      where: {
        OR: [
          { uploadedById: id },
          { task: { assigneeId: id } },
          { task: { createdById: id } },
          { task: { project: { ownerId: id } } },
        ],
      },
      select: { storageKey: true },
    });

    await prisma.user.delete({ where: { id } });
    await deletePrivateFiles(attachments.map((a) => a.storageKey));

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
