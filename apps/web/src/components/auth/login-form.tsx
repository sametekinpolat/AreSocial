"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/auth/password-input";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import type { OAuthProvider } from "@/lib/auth-providers";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { loginAction } from "@/actions/auth";

export function LoginForm({
  callbackUrl,
  initialError = null,
  initialIdentifier,
  providers,
}: {
  callbackUrl: string;
  /** Configured OAuth providers (#38), from the server. */
  providers: OAuthProvider[];
  initialError?: string | null;
  /** Prefills "Email or username", and puts the cursor in the password. */
  initialIdentifier?: string;
}) {
  const router = useRouter();
  const finish = useFinishSignIn();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(initialError);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await loginAction(formData);
      if (result?.requiresVerification) {
        const email = result.email ?? String(formData.get("identifier") ?? "");
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
      } else if (result?.error) {
        setError(result.error);
      } else if (result?.success) {
        await finish(callbackUrl);
      }
    });
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <Field id="identifier" label="Email or username">
          <Input
            id="identifier"
            name="identifier"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            defaultValue={initialIdentifier}
            required
            autoFocus={!initialIdentifier}
            disabled={isPending}
            aria-invalid={!!error || undefined}
          />
        </Field>

        <Field id="password" label="Password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            autoFocus={!!initialIdentifier}
            required
            disabled={isPending}
            aria-invalid={!!error || undefined}
          />
        </Field>

        <p className="-mt-2 text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-tint-text hover:underline">
            Forgot your password?
          </Link>
        </p>

        <Button type="submit" size="md" disabled={isPending} className="w-full">
          {isPending ? (
            <>
              <Loader2 className="animate-spin" /> Signing in…
            </>
          ) : (
            <>
              Log in <ArrowRight />
            </>
          )}
        </Button>
      </form>

      <OAuthButtons providers={providers} />
    </div>
  );
}
