import { requireSession } from "@/lib/auth-guard";
import { AppShell } from "@/components/layout/app-shell";

export default async function ProtectedAppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireSession({ redirectOnUnauth: true });

  return (
    <AppShell user={{ name: user.name, email: user.email, role: user.role }}>
      {children}
    </AppShell>
  );
}
