import { requireProjectAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { deletePrivateFiles } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const attachment = await prisma.attachment.findUnique({
      where: { id },
      include: { task: { select: { id: true, projectId: true, title: true } } },
    });
    if (!attachment) {
      throw new AppError("NOT_FOUND", 404, "Lampiran tidak ditemukan.");
    }

    const { user } = await requireProjectAccess(attachment.task.projectId);

    await prisma.$transaction(async (tx) => {
      await tx.attachment.delete({ where: { id } });
      await logActivity(
        attachment.task.projectId,
        user.id,
        "ATTACHMENT_DELETED",
        {
          taskId: attachment.task.id,
          taskTitle: attachment.task.title,
          fileName: attachment.originalName,
        },
        tx
      );
    });

    await deletePrivateFiles([attachment.storageKey]);

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
