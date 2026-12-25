import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = typeof prisma | Prisma.TransactionClient;

export async function logActivity(
  projectId: string,
  actorId: string,
  action: string,
  metadata?: Prisma.InputJsonValue,
  db: DbClient = prisma
): Promise<void> {
  await db.activityLog.create({
    data: { projectId, actorId, action, metadata },
  });
}
