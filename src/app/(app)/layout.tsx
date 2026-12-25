import Link from "next/link";
import { Role } from "@prisma/client";
import { FolderKanban, Layers, Shield } from "lucide-react";
import { requireSession } from "@/lib/auth-guard";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/auth/logout-button";

export default async function ProtectedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireSession({ redirectOnUnauth: true });

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Layers className="size-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight">
                TaskFlow
              </span>
            </Link>

            <nav className="flex items-center gap-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <FolderKanban className="size-4" />
                <span>Dashboard</span>
              </Link>
              {user.role === Role.ADMIN && (
                <Link
                  href="/admin/users"
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Shield className="size-4" />
                  <span>Admin Users</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <div className="text-right">
                <p className="text-xs font-medium leading-none">{user.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {user.email}
                </p>
              </div>
              <Badge variant={user.role === Role.ADMIN ? "default" : "secondary"}>
                {user.role}
              </Badge>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
