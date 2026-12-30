"use client";

import { useEffect, useState, useTransition } from "react";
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
import { TwoFactorStep, type TwoFactorChallenge } from "@/components/auth/two-factor-step";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";
import { usePendingEmail } from "@/hooks/use-pending-email";
import { loginAction, sendTwoFactorEmailCodeAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { clearPendingEmail, savePendingEmail } from "@/lib/pending-email";

export function LoginForm({
  callbackUrl,
  initialError = null,
  providers,
  supportEmail = null,
}: {
  callbackUrl: string;
  /** Configured OAuth providers (#38), from the server. */
  providers: OAuthProvider[];
  initialError?: string | null;
  /** Shown under "Lost access?" on the code step (#349). */
  supportEmail?: string | null;
}) {
  const router = useRouter();
  const finish = useFinishSignIn();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(initialError);
  // Kept while the code step is open, so coming back needs only the password.
  const [typed, setTyped] = useState<string>();
  // From "Your email is verified" (#306): only the password is left to type.
  // Used once: the form keeps it and the tab forgets it (#487).
  const saved = usePendingEmail("login");
  const [prefill, setPrefill] = useState<string>();
  if (saved && prefill === undefined) setPrefill(saved);
  useEffect(() => {
    if (prefill) clearPendingEmail("login");
  }, [prefill]);
  const identifier = typed ?? prefill;
  const [secondStep, setSecondStep] = useState<
    (TwoFactorChallenge & { initialNotice?: string | null; initialError?: string | null }) | null
  >(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    // eslint-disable-next-line no-restricted-syntax -- changes who is signed in: another page could open for the wrong account
    startTransition(async () => {
      const result = await callAction(() => loginAction(formData));
      if ("requestFailed" in result) {
        setError(result.error);
      } else if (result?.requiresVerification) {
        savePendingEmail("verify", result.email);
        router.push("/verify-email");
      } else if (result?.error) {
        setError(result.error);
      } else if (result?.twoFactor) {
        const { challenge, methods } = result.twoFactor;
        setTyped(String(formData.get("identifier") ?? ""));
        // With only email codes there is one thing to do, so the code is already on its way.
        const sent = methods.includes("totp") ? null : await callAction(() => sendTwoFactorEmailCodeAction(challenge));
        setSecondStep({
          challenge,
          methods,
          initialNotice: sent && "message" in sent ? sent.message : null,
          initialError: sent && "error" in sent ? sent.error : null,
        });
      } else if (result?.success) {
        await finish(callbackUrl);
      }
    });
  }

  function backToPassword(message: string | null) {
    setSecondStep(null);
    setError(message);
  }

  if (secondStep) {
    return (
      <TwoFactorStep
        {...secondStep}
        supportEmail={supportEmail}
        onExpired={backToPassword}
        onBack={() => backToPassword(null)}
        onSignedIn={() => finish(callbackUrl)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* `key`: `defaultValue` and `autoFocus` only count when a field first appears.
          `method`: sent before the scripts load, the fields must not end up in the address (#487). */}
      <form key={prefill} method="post" onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <Field id="identifier" label="Email or username">
          <Input
            id="identifier"
            name="identifier"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="you@example.com"
            defaultValue={identifier}
            required
            autoFocus={!identifier}
            disabled={isPending}
            aria-invalid={!!error || undefined}
          />
        </Field>

        <Field id="password" label="Password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            autoFocus={!!identifier}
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
