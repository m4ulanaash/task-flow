import { Prisma, TaskStatus } from "@prisma/client";
import { requireProjectAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { createTaskSchema, taskFilterSchema } from "@/lib/validations/api";
import {
  assertValidDueDateOnCreate,
  parseDueDateInput,
} from "@/lib/domain/task-date";
import { validateAttachmentUpload } from "@/lib/domain/file-validation";
import { deletePrivateFiles, savePrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true, image: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  attachments: {
    orderBy: { createdAt: "desc" as const },
    select: {
      id: true,
      taskId: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      uploadedBy: { select: { id: true, name: true } },
    },
  },
};

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { id: projectId } = await params;
    await requireProjectAccess(projectId);

    const url = new URL(request.url);
    const cleanParam = (key: string) => {
      const val = url.searchParams.get(key)?.trim();
      return !val || val === "ALL" ? undefined : val;
    };

    const filters = taskFilterSchema.parse({
      q: cleanParam("q"),
      status: cleanParam("status"),
      assigneeId: cleanParam("assigneeId"),
      priority: cleanParam("priority"),
    });

    const where: Prisma.TaskWhereInput = {
      projectId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.assigneeId ? { assigneeId: filters.assigneeId } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: "insensitive" } },
              { description: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      include: taskInclude,
    });

    return apiSuccess(tasks);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  let savedStorageKey: string | null = null;

  try {
    const { id: projectId } = await params;
    const { user } = await requireProjectAccess(projectId);

    const contentType = request.headers.get("content-type") || "";
    let rawPayload: Record<string, unknown>;
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawPayload = {
        title: formData.get("title"),
        description: formData.get("description"),
        assigneeId: formData.get("assigneeId"),
        dueDate: formData.get("dueDate"),
        priority: formData.get("priority"),
        status: formData.get("status") ?? undefined,
      };
      const fileEntry = formData.get("attachment") ?? formData.get("file");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        uploadedFile = fileEntry;
      }
    } else {
      rawPayload = (await request.json()) as Record<string, unknown>;
    }

    if (
      typeof rawPayload.status === "string" &&
      rawPayload.status.length > 0 &&
      rawPayload.status !== TaskStatus.TODO
    ) {
      throw new AppError(
        "INVALID_INITIAL_STATUS",
        422,
        "Task baru tidak boleh dibuat langsung dengan status selain To Do."
      );
    }

    const input = createTaskSchema.parse(rawPayload);
    const dueDate = parseDueDateInput(input.dueDate);
    assertValidDueDateOnCreate(dueDate);

    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: input.assigneeId } },
    });
    if (!member) {
      throw new AppError(
        "INVALID_ASSIGNEE",
        400,
        "Assignee harus merupakan anggota proyek ini."
      );
    }

    let validatedFile: ReturnType<typeof validateAttachmentUpload> | null = null;
    if (uploadedFile) {
      const buffer = Buffer.from(await uploadedFile.arrayBuffer());
      validatedFile = validateAttachmentUpload({
        filename: uploadedFile.name,
        mimeType: uploadedFile.type,
        buffer,
      });
      savedStorageKey = await savePrivateFile(buffer, validatedFile.safeExt);
    }

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          projectId,
          title: input.title,
          description: input.description,
          status: TaskStatus.TODO,
          priority: input.priority,
          dueDate,
          assigneeId: input.assigneeId,
          createdById: user.id,
          ...(validatedFile && savedStorageKey
            ? {
                attachments: {
                  create: {
                    uploadedById: user.id,
                    originalName: validatedFile.originalName,
                    storageKey: savedStorageKey,
                    mimeType: validatedFile.mimeType,
                    sizeBytes: validatedFile.sizeBytes,
                  },
                },
              }
            : {}),
        },
        include: taskInclude,
      });

      await logActivity(
        projectId,
        user.id,
        "TASK_CREATED",
        { taskId: created.id, taskTitle: created.title, assigneeId: created.assigneeId },
        tx
      );

      if (validatedFile) {
        await logActivity(
          projectId,
          user.id,
          "ATTACHMENT_UPLOADED",
          { taskId: created.id, fileName: validatedFile.originalName },
          tx
        );
      }

      return created;
    });

    return apiSuccess(task, 201);
  } catch (error) {
    if (savedStorageKey) {
      await deletePrivateFiles([savedStorageKey]);
    }
    return handleApiError(error);
  }
}
