import { requireProjectAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { validateAttachmentUpload } from "@/lib/domain/file-validation";
import { deletePrivateFiles, savePrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ taskId: string }>;
}

export async function POST(request: Request, { params }: RouteContext) {
  let savedStorageKey: string | null = null;

  try {
    const { taskId } = await params;
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, projectId: true, title: true },
    });
    if (!task) {
      throw new AppError("NOT_FOUND", 404, "Task tidak ditemukan.");
    }

    const { user } = await requireProjectAccess(task.projectId);

    const formData = await request.formData();
    const fileEntry = formData.get("file") ?? formData.get("attachment");
    if (!(fileEntry instanceof File)) {
      throw new AppError("MISSING_FILE", 400, "File lampiran wajib disertakan.");
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const validated = validateAttachmentUpload({
      filename: fileEntry.name,
      mimeType: fileEntry.type,
      buffer,
    });

    savedStorageKey = await savePrivateFile(buffer, validated.safeExt);

    const attachment = await prisma.$transaction(async (tx) => {
      const created = await tx.attachment.create({
        data: {
          taskId: task.id,
          uploadedById: user.id,
          originalName: validated.originalName,
          storageKey: savedStorageKey!,
          mimeType: validated.mimeType,
          sizeBytes: validated.sizeBytes,
        },
        select: {
          id: true,
          taskId: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
          uploadedBy: { select: { id: true, name: true } },
        },
      });

      await logActivity(
        task.projectId,
        user.id,
        "ATTACHMENT_UPLOADED",
        { taskId: task.id, taskTitle: task.title, fileName: created.originalName },
        tx
      );

      return created;
    });

    return apiSuccess(attachment, 201);
  } catch (error) {
    if (savedStorageKey) {
      await deletePrivateFiles([savedStorageKey]);
    }
    return handleApiError(error);
  }
}
