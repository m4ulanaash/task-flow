import Link from "next/link";
import { Role } from "@prisma/client";
import { ShieldAlert, Users } from "lucide-react";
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
import { buttonVariants } from "@/components/ui/button";
import { UsersTable } from "@/components/admin/users-table";
import { cn } from "@/lib/utils";

export default async function AdminUsersPage() {
  const currentUser = await requireSession({
    redirectOnUnauth: true,
    callbackUrl: "/admin/users",
  });

  if (currentUser.role !== Role.ADMIN) {
    return (
      <Card className="mx-auto mt-8 max-w-lg shadow-none">
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="size-5" />
            <CardTitle>403 — Akses Ditolak</CardTitle>
          </div>
          <CardDescription>
            Halaman ini hanya dapat diakses oleh pengguna dengan peran Admin.
          </CardDescription>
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

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Admin Console
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Manajemen Pengguna
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ubah peran global (MEMBER &harr; ADMIN) atau hapus akun pengguna. Perubahan berlaku seketika.
          </p>
        </div>
        <Badge variant="default" className="w-fit gap-1">
          <Users className="size-3" />
          {users.length} Pengguna
        </Badge>
      </div>

      <UsersTable
        currentAdminId={currentUser.id}
        initialUsers={users.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
