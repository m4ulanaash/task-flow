import { getConfiguredOAuthProviders } from "@/lib/auth";
import { LoginForm } from "@/components/auth/login-form";

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string }>;
}

function getSafeCallbackUrl(rawUrl: string | undefined): string {
  if (!rawUrl || !rawUrl.startsWith("/") || rawUrl.startsWith("//")) {
    return "/dashboard";
  }
  return rawUrl;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);
  const oauthProviders = getConfiguredOAuthProviders();

  return (
    <LoginForm
      callbackUrl={callbackUrl}
      oauthProviders={oauthProviders}
      showDemoAccounts={process.env.NODE_ENV !== "production"}
    />
  );
}
