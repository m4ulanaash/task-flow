import { Role } from "@prisma/client";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { apiSuccess, handleApiError } from "@/lib/api-response";
import { createProjectSchema } from "@/lib/validations/api";
import { logActivity } from "@/lib/activity";

export async function GET() {
  try {
    const user = await requireSession();

    const where =
      user.role === Role.ADMIN
        ? {}
        : {
            OR: [
              { ownerId: user.id },
              { members: { some: { userId: user.id } } },
            ],
          };

    const projects = await prisma.project.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        owner: { select: { id: true, name: true, email: true, image: true } },
        _count: { select: { members: true, tasks: true } },
        tasks: { select: { status: true } },
      },
    });

    return apiSuccess(projects);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSession();
    const body = createProjectSchema.parse(await request.json());

    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          name: body.name,
          description: body.description ?? null,
          ownerId: user.id,
          members: { create: { userId: user.id } },
        },
        include: {
          owner: { select: { id: true, name: true, email: true, image: true } },
          _count: { select: { members: true, tasks: true } },
        },
      });

      await logActivity(
        created.id,
        user.id,
        "PROJECT_CREATED",
        { projectName: created.name },
        tx
      );

      return created;
    });

    return apiSuccess(project, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
