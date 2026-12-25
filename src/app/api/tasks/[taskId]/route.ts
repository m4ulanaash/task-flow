import { requireProjectAccess } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { updateTaskSchema } from "@/lib/validations/api";
import { assertValidTaskStatusTransition } from "@/lib/domain/task-status";
import {
  assertValidDueDateOnUpdate,
  parseDueDateInput,
} from "@/lib/domain/task-date";
import { deletePrivateFiles } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ taskId: string }>;
}

const taskDetailInclude = {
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

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { taskId } = await params;
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: taskDetailInclude,
    });
    if (!task) {
      throw new AppError("NOT_FOUND", 404, "Task tidak ditemukan.");
    }

    await requireProjectAccess(task.projectId);
    return apiSuccess(task);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { taskId } = await params;
    const existing = await prisma.task.findUnique({ where: { id: taskId } });
    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Task tidak ditemukan.");
    }

    const { user } = await requireProjectAccess(existing.projectId);
    const input = updateTaskSchema.parse(await request.json());

    if (input.status !== undefined) {
      assertValidTaskStatusTransition(existing.status, input.status);
    }

    let nextDueDate: Date | undefined;
    if (input.dueDate !== undefined) {
      nextDueDate = parseDueDateInput(input.dueDate);
      assertValidDueDateOnUpdate(existing.dueDate, nextDueDate);
    }

    if (input.assigneeId !== undefined) {
      const member = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: {
            projectId: existing.projectId,
            userId: input.assigneeId,
          },
        },
      });
      if (!member) {
        throw new AppError(
          "INVALID_ASSIGNEE",
          400,
          "Assignee harus merupakan anggota proyek ini."
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.task.update({
        where: { id: taskId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
          ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}),
        },
        include: taskDetailInclude,
      });

      const statusChanged =
        input.status !== undefined && input.status !== existing.status;

      if (statusChanged) {
        await logActivity(
          existing.projectId,
          user.id,
          "TASK_STATUS_CHANGED",
          {
            taskId: next.id,
            taskTitle: next.title,
            from: existing.status,
            to: next.status,
          },
          tx
        );
      } else {
        await logActivity(
          existing.projectId,
          user.id,
          "TASK_UPDATED",
          { taskId: next.id, taskTitle: next.title },
          tx
        );
      }

      return next;
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { taskId } = await params;
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: { attachments: { select: { storageKey: true } } },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Task tidak ditemukan.");
    }

    const { user } = await requireProjectAccess(existing.projectId);

    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: taskId } });
      await logActivity(
        existing.projectId,
        user.id,
        "TASK_DELETED",
        { taskId: existing.id, taskTitle: existing.title },
        tx
      );
    });

    await deletePrivateFiles(existing.attachments.map((a) => a.storageKey));

    return apiSuccess({ deleted: true, id: taskId });
  } catch (error) {
    return handleApiError(error);
  }
}
