"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export interface ConfiguredOAuthProviders {
  github: boolean;
  google: boolean;
}

interface OAuthButtonsProps {
  providers: ConfiguredOAuthProviders;
  callbackUrl: string;
  onError: (message: string) => void;
}

export function OAuthButtons({
  providers,
  callbackUrl,
  onError,
}: OAuthButtonsProps) {
  const [loadingProvider, setLoadingProvider] = useState<
    "github" | "google" | null
  >(null);

  async function handleOAuthSignIn(provider: "github" | "google") {
    if (!providers[provider]) {
      const envHint =
        provider === "github"
          ? "GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET"
          : "GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET";
      onError(
        `OAuth ${provider === "github" ? "GitHub" : "Google"} belum dikonfigurasi di .env (${envHint}).`
      );
      return;
    }

    onError("");
    setLoadingProvider(provider);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: callbackUrl,
      });
      if (result.error) {
        onError(result.error.message || "Gagal melakukan autentikasi OAuth.");
        setLoadingProvider(null);
      }
    } catch {
      onError("Terjadi kesalahan saat menghubungkan ke penyedia OAuth.");
      setLoadingProvider(null);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={loadingProvider !== null}
        onClick={() => handleOAuthSignIn("github")}
      >
        {loadingProvider === "github" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4 fill-current"
          >
            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.24 2.75.12 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
          </svg>
        )}
        <span>GitHub</span>
      </Button>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={loadingProvider !== null}
        onClick={() => handleOAuthSignIn("google")}
      >
        {loadingProvider === "google" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
            />
          </svg>
        )}
        <span>Google</span>
      </Button>
    </div>
  );
}
