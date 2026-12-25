import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Layers, Lock, ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/auth-guard";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-background via-background to-muted/40">
      <header className="border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Layers className="size-4" />
            </div>
            <span className="text-base font-semibold tracking-tight">TaskFlow</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <div className="inline-flex items-center gap-2 rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5 text-primary" />
          SEAL Batch 1 2027 — Fullstack Project &amp; Task Management
        </div>

        <h1 className="mt-6 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
          Kelola proyek dan alur kerja tim secara terstruktur dan aman.
        </h1>

        <p className="mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
          TaskFlow menyatukan manajemen proyek, kontrol akses berbasis peran (RBAC),
          workflow tugas berurutan, dan lampiran privat dalam satu workspace modern.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "default", size: "lg" }), "gap-2 px-5")}
          >
            Masuk ke Workspace
            <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/register"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "px-5")}
          >
            Buat Akun Baru
          </Link>
        </div>

        <div className="mt-14 grid w-full max-w-3xl gap-4 text-left sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-4">
            <Lock className="size-5 text-primary" />
            <h2 className="mt-3 text-sm font-semibold">Server-Side RBAC</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Isolasi akses proyek antar anggota serta kontrol penuh Admin terverifikasi di server.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <CheckCircle2 className="size-5 text-primary" />
            <h2 className="mt-3 text-sm font-semibold">Workflow Berurutan</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Transisi status ketat To Do &rarr; In Progress &rarr; Done yang tahan manipulasi.
            </p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <ShieldCheck className="size-5 text-primary" />
            <h2 className="mt-3 text-sm font-semibold">Lampiran Privat</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Validasi magic bytes, batas 2 MB, dan unduhan terotentikasi di luar folder publik.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
