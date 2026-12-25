import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requireProjectAccess } from "@/lib/auth-guard";
import { AuthError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { ProjectWorkspace } from "@/components/projects/project-workspace";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { id } = await params;

  let access;
  try {
    access = await requireProjectAccess(id, {
      redirectOnUnauth: true,
      callbackUrl: `/projects/${id}`,
    });
  } catch (err) {
    if (err instanceof AuthError && (err.status === 403 || err.status === 404)) {
      return (
        <Card className="mx-auto mt-8 max-w-lg shadow-none">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="size-5" />
              <CardTitle>
                {err.status === 403
                  ? "403 — Akses Ditolak"
                  : "404 — Proyek Tidak Ditemukan"}
              </CardTitle>
            </div>
            <CardDescription>{err.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Kembali ke Dashboard
            </Link>
          </CardContent>
        </Card>
      );
    }
    throw err;
  }

  const project = await prisma.project.findUniqueOrThrow({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      members: {
        orderBy: { joinedAt: "asc" },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
      tasks: {
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          createdBy: { select: { id: true, name: true } },
          attachments: {
            orderBy: { createdAt: "desc" },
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
        },
      },
      activityLogs: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          actor: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  return (
    <ProjectWorkspace
      initialProject={{
        id: project.id,
        name: project.name,
        description: project.description,
        ownerId: project.ownerId,
        owner: project.owner,
        canManage: access.isOwner || access.isAdmin,
        members: project.members.map((m) => ({
          id: m.id,
          userId: m.userId,
          joinedAt: m.joinedAt.toISOString(),
          user: m.user,
        })),
        activityLogs: project.activityLogs.map((l) => ({
          id: l.id,
          action: l.action,
          metadata:
            l.metadata && typeof l.metadata === "object" && !Array.isArray(l.metadata)
              ? (l.metadata as Record<string, unknown>)
              : null,
          createdAt: l.createdAt.toISOString(),
          actor: l.actor,
        })),
      }}
      initialTasks={project.tasks.map((t) => ({
        id: t.id,
        projectId: t.projectId,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate.toISOString(),
        assigneeId: t.assigneeId,
        assignee: t.assignee,
        createdBy: t.createdBy,
        attachments: t.attachments.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        })),
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      }))}
    />
  );
}
