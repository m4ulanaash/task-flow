import { requireProjectOwnerOrAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ id: string; userId: string }>;
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { id: projectId, userId } = await params;
    const { user: actor, project } = await requireProjectOwnerOrAdmin(projectId);

    if (userId === project.ownerId) {
      throw new AppError(
        "CANNOT_REMOVE_OWNER",
        400,
        "Owner proyek tidak dapat dihapus dari daftar anggota."
      );
    }

    const membership = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: { user: { select: { email: true, name: true } } },
    });
    if (!membership) {
      throw new AppError("MEMBER_NOT_FOUND", 404, "Anggota tidak ditemukan pada proyek ini.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.projectMember.delete({
        where: { projectId_userId: { projectId, userId } },
      });

      await logActivity(
        projectId,
        actor.id,
        "MEMBER_REMOVED",
        { memberId: userId, memberEmail: membership.user.email, memberName: membership.user.name },
        tx
      );
    });

    return apiSuccess({ removed: true, projectId, userId });
  } catch (error) {
    return handleApiError(error);
  }
}
