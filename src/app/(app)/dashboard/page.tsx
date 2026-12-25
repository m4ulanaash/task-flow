import Link from "next/link";
import { Role, TaskStatus } from "@prisma/client";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Users,
} from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";

export default async function DashboardPage() {
  const user = await requireSession({
    redirectOnUnauth: true,
    callbackUrl: "/dashboard",
  });

  const projectWhere =
    user.role === Role.ADMIN
      ? {}
      : {
          OR: [
            { ownerId: user.id },
            { members: { some: { userId: user.id } } },
          ],
        };

  const projects = await prisma.project.findMany({
    where: projectWhere,
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { members: true, tasks: true } },
      tasks: { select: { status: true } },
    },
  });

  let todoCount = 0;
  let inProgressCount = 0;
  let doneCount = 0;

  for (const project of projects) {
    for (const task of project.tasks) {
      if (task.status === TaskStatus.TODO) todoCount += 1;
      else if (task.status === TaskStatus.IN_PROGRESS) inProgressCount += 1;
      else if (task.status === TaskStatus.DONE) doneCount += 1;
    }
  }

  const metrics = [
    { label: "Total Proyek", value: projects.length, icon: FolderKanban, accent: "text-primary" },
    { label: "To Do", value: todoCount, icon: ListTodo, accent: "text-slate-600" },
    { label: "In Progress", value: inProgressCount, icon: Clock, accent: "text-amber-600" },
    { label: "Done", value: doneCount, icon: CheckCircle2, accent: "text-emerald-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {user.role === Role.ADMIN ? "Admin Overview" : "Workspace"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Dashboard Proyek</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Halo, {user.name}. Pilih proyek untuk mengelola tugas dan progres tim.
          </p>
        </div>
        <CreateProjectDialog />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.label} size="sm" className="shadow-none">
              <CardHeader className="flex flex-row items-center justify-between pb-1">
                <CardDescription className="text-xs font-medium">
                  {m.label}
                </CardDescription>
                <Icon className={`size-4 ${m.accent}`} />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold tabular-nums">{m.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Daftar Proyek ({projects.length})
          </h2>
        </div>

        {projects.length === 0 ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <FolderKanban className="size-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold">Belum ada proyek</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                Buat proyek pertama Anda untuk mulai mengundang anggota dan membagi tugas tim.
              </p>
              <div className="mt-4">
                <CreateProjectDialog />
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => {
              const isOwner = project.ownerId === user.id;
              const roleLabel = isOwner
                ? "Owner"
                : user.role === Role.ADMIN
                  ? "Admin View"
                  : "Member";
              const total = project._count.tasks;
              const done = project.tasks.filter(
                (t) => t.status === TaskStatus.DONE
              ).length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;

              return (
                <Link
                  key={project.id}
                  href={`/projects/${project.id}`}
                  className="group block focus-visible:outline-none"
                >
                  <Card className="h-full shadow-none transition-colors duration-150 group-hover:ring-primary/50 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="flex items-center gap-1.5 text-base font-semibold group-hover:text-primary">
                          <span>{project.name}</span>
                          <ArrowUpRight className="size-4 opacity-40 transition-opacity group-hover:opacity-100" />
                        </CardTitle>
                        <Badge variant={isOwner ? "default" : "outline"}>
                          {roleLabel}
                        </Badge>
                      </div>
                      <CardDescription className="line-clamp-2 text-xs">
                        {project.description || "Tidak ada deskripsi proyek."}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>Progres selesai</span>
                          <span className="font-mono tabular-nums">
                            {done}/{total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t pt-2.5 text-xs text-muted-foreground">
                        <span>Owner: {project.owner.name}</span>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5" />
                            {project._count.members}
                          </span>
                          <span>{total} task</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
