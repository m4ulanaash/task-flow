import { TaskStatus } from "@prisma/client";
import {
  requireProjectAccess,
  requireProjectOwnerOrAdmin,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { apiSuccess, handleApiError } from "@/lib/api-response";
import { updateProjectSchema } from "@/lib/validations/api";
import { deletePrivateFiles } from "@/lib/storage";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { isOwner, isAdmin } = await requireProjectAccess(id);

    const project = await prisma.project.findUniqueOrThrow({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true, image: true } },
        members: {
          orderBy: { joinedAt: "asc" },
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true, role: true },
            },
          },
        },
        tasks: { select: { status: true } },
        activityLogs: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: {
            actor: { select: { id: true, name: true, email: true, image: true } },
          },
        },
      },
    });

    const stats = {
      totalTasks: project.tasks.length,
      todo: project.tasks.filter((t) => t.status === TaskStatus.TODO).length,
      inProgress: project.tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
      done: project.tasks.filter((t) => t.status === TaskStatus.DONE).length,
    };

    return apiSuccess({
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      owner: project.owner,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      canManage: isOwner || isAdmin,
      members: project.members,
      stats,
      activityLogs: project.activityLogs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    await requireProjectOwnerOrAdmin(id);
    const body = updateProjectSchema.parse(await request.json());

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true, image: true } },
      },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    await requireProjectOwnerOrAdmin(id);

    const attachments = await prisma.attachment.findMany({
      where: { task: { projectId: id } },
      select: { storageKey: true },
    });

    await prisma.project.delete({ where: { id } });
    await deletePrivateFiles(attachments.map((a) => a.storageKey));

    return apiSuccess({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
