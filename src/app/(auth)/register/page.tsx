import { getConfiguredOAuthProviders } from "@/lib/auth";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  const oauthProviders = getConfiguredOAuthProviders();

  return <RegisterForm oauthProviders={oauthProviders} />;
}
