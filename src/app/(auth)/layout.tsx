import Link from "next/link";
import { redirect } from "next/navigation";
import { Layers } from "lucide-react";
import { getSessionUser } from "@/lib/auth-guard";

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-85"
      >
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Layers className="size-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight">TaskFlow</span>
      </Link>

      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
