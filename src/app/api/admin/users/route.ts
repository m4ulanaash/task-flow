import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    await requireAdmin();

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            ownedProjects: true,
            memberships: true,
            assignedTasks: true,
          },
        },
      },
    });

    return apiSuccess(users);
  } catch (error) {
    return handleApiError(error);
  }
}
