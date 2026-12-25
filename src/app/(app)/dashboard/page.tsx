import { Role, TaskStatus } from "@prisma/client";
import { CheckCircle2, Clock, FolderKanban, ListTodo, Users } from "lucide-react";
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
      owner: { select: { id: true, name: true, email: true } },
      _count: {
        select: {
          members: true,
          tasks: true,
        },
      },
      tasks: {
        select: { status: true },
      },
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Selamat datang kembali, {user.name}. Berikut ringkasan proyek yang dapat Anda akses.
          </p>
        </div>
        <Badge variant={user.role === Role.ADMIN ? "default" : "secondary"} className="w-fit">
          {user.role === Role.ADMIN ? "Admin View (All Projects)" : "Member Workspace"}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription>Total Proyek</CardDescription>
            <FolderKanban className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{projects.length}</p>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription>To Do</CardDescription>
            <ListTodo className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{todoCount}</p>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription>In Progress</CardDescription>
            <Clock className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{inProgressCount}</p>
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardDescription>Done</CardDescription>
            <CheckCircle2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{doneCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold tracking-tight">Daftar Proyek</h2>

        {projects.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada proyek yang dapat diakses.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((project) => {
              const isOwner = project.ownerId === user.id;
              const roleLabel = isOwner
                ? "Owner"
                : user.role === Role.ADMIN
                  ? "Admin View"
                  : "Member";

              return (
                <Card key={project.id} className="transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle>{project.name}</CardTitle>
                      <Badge variant={isOwner ? "default" : "outline"}>
                        {roleLabel}
                      </Badge>
                    </div>
                    <CardDescription className="line-clamp-2">
                      {project.description || "Tidak ada deskripsi proyek."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Owner: {project.owner.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {project._count.members} anggota
                      </span>
                      <span>{project._count.tasks} task</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
