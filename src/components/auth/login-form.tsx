"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, LogIn } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  OAuthButtons,
  type ConfiguredOAuthProviders,
} from "@/components/auth/oauth-buttons";

interface LoginFormProps {
  callbackUrl: string;
  oauthProviders: ConfiguredOAuthProviders;
  showDemoAccounts: boolean;
}

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@taskflow.dev", password: "Admin123!", role: "ADMIN" },
  { label: "Budi", email: "budi@taskflow.dev", password: "Member123!", role: "MEMBER" },
  { label: "Siti", email: "siti@taskflow.dev", password: "Member123!", role: "MEMBER" },
] as const;

export function LoginForm({
  callbackUrl,
  oauthProviders,
  showDemoAccounts,
}: LoginFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string>("");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginInput) {
    setServerError("");

    try {
      const result = await authClient.signIn.email({
        email: values.email,
        password: values.password,
      });

      if (result.error) {
        setServerError(
          result.error.message || "Email atau password tidak valid."
        );
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setServerError("Gagal terhubung ke server. Silakan coba lagi.");
    }
  }

  function fillDemoAccount(email: string, password: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
    setServerError("");
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl">Masuk ke TaskFlow</CardTitle>
        <CardDescription>
          Gunakan akun email Anda atau lanjutkan dengan OAuth.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {serverError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <OAuthButtons
          providers={oauthProviders}
          callbackUrl={callbackUrl}
          onError={setServerError}
        />

        <div className="relative flex items-center justify-center py-1">
          <Separator />
          <span className="absolute bg-card px-2.5 text-xs text-muted-foreground">
            atau masuk dengan email
          </span>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="nama@taskflow.dev"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <LogIn className="size-4" />
                Masuk
              </>
            )}
          </Button>
        </form>

        {showDemoAccounts && (
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Akun Demo Seeder (klik untuk isi cepat):
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <Button
                  key={account.email}
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => fillDemoAccount(account.email, account.password)}
                >
                  <span>{account.label}</span>
                  <Badge
                    variant={account.role === "ADMIN" ? "default" : "secondary"}
                    className="h-4 px-1 text-[10px]"
                  >
                    {account.role}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-center text-xs text-muted-foreground">
        Belum punya akun?&nbsp;
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Daftar sekarang
        </Link>
      </CardFooter>
    </Card>
  );
}
