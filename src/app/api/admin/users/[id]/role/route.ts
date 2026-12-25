import { assertNotSelfAdminAction, requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { AppError, apiSuccess, handleApiError } from "@/lib/api-response";
import { updateUserRoleSchema } from "@/lib/validations/api";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const currentAdmin = await requireAdmin();
    assertNotSelfAdminAction(currentAdmin.id, id);

    const { role } = updateUserRoleSchema.parse(await request.json());

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", 404, "Pengguna tidak ditemukan.");
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        updatedAt: true,
      },
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
