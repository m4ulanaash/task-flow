import { requireProjectOwnerOrAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { addMemberSchema } from "@/lib/validations/api";
import { logActivity } from "@/lib/activity";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id: projectId } = await params;
    const { user: actor } = await requireProjectOwnerOrAdmin(projectId);
    const { email } = addMemberSchema.parse(await request.json());

    const targetUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, image: true, role: true },
    });
    if (!targetUser) {
      throw new AppError("USER_NOT_FOUND", 404, "Pengguna dengan email tersebut tidak ditemukan.");
    }

    const existing = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: targetUser.id } },
    });
    if (existing) {
      throw new AppError("ALREADY_MEMBER", 409, "Pengguna sudah menjadi anggota proyek ini.");
    }

    const membership = await prisma.$transaction(async (tx) => {
      const created = await tx.projectMember.create({
        data: { projectId, userId: targetUser.id },
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true, role: true },
          },
        },
      });

      await logActivity(
        projectId,
        actor.id,
        "MEMBER_ADDED",
        { memberId: targetUser.id, memberEmail: targetUser.email, memberName: targetUser.name },
        tx
      );

      return created;
    });

    return apiSuccess(membership, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
