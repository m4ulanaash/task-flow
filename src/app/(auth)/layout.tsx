import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth-guard";
import { TaskFlowLogo } from "@/components/brand/taskflow-logo";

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
        <TaskFlowLogo className="size-9 shadow-sm" />
        <span className="text-lg font-semibold tracking-tight">TaskFlow</span>
      </Link>

      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
