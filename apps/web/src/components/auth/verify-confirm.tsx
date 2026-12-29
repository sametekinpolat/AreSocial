"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Ban, Loader2, MailCheck } from "lucide-react";
import { SIGN_UP_LINK_TEXT } from "@aresocial/shared/email-links";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { loginAction } from "@/actions/auth";
import { refuseSignUpAction, verifyWithPasswordAction } from "@/actions/verify";
import { callAction } from "@/lib/call-action";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { TwoFactorStep, type TwoFactorChallenge } from "@/components/auth/two-factor-step";
import { VerifyStatus } from "@/components/auth/verify-status";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useFinishSignIn } from "@/hooks/use-finish-sign-in";

/**
 * A sign-up link opened away from the browser that registered (#397): names
 * the account and asks for its password, then logs in the normal way.
 * Whoever got the link without signing up can cancel the sign-up instead.
 */
export function VerifyConfirm({ token, username }: { token: string; username: string | null }) {
  const finish = useFinishSignIn();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"verified" | "refused" | null>(null);
  const [secondStep, setSecondStep] = useState<TwoFactorChallenge | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password") ?? "");

    // eslint-disable-next-line no-restricted-syntax -- changes who is signed in: another page could open for the wrong account
    startTransition(async () => {
      const verified = await callAction(() => verifyWithPasswordAction(token, password));
      if (!verified.ok) return setError(verified.error);

      const credentials = new FormData();
      credentials.set("identifier", verified.email);
      credentials.set("password", password);
      const login = await callAction(() => loginAction(credentials));
      if ("requestFailed" in login) setOutcome("verified");
      else if (login.success) await finish("/");
      else if (login.twoFactor) setSecondStep(login.twoFactor);
      // Verified all the same: the login page takes it from here.
      else setOutcome("verified");
    });
  }

  function refuse() {
    setError(null);
    // eslint-disable-next-line no-restricted-syntax -- ends the sign-up: another page could open before it's refused
    startTransition(async () => {
      const result = await callAction(() => refuseSignUpAction(token));
      if (result.error) setError(result.error);
      else setOutcome("refused");
    });
  }

  if (outcome === "verified") return <VerifyStatus result={{ ok: true }} />;
  if (outcome === "refused") {
    return <AuthShell icon={<Ban />} iconTone="tint" title={SIGN_UP_LINK_TEXT.refusedHeading} description={SIGN_UP_LINK_TEXT.refused} />;
  }
  if (secondStep) {
    const toLogin = () => setOutcome("verified");
    return (
      <AuthShell title={SIGN_UP_LINK_TEXT.verifiedHeading}>
        <TwoFactorStep {...secondStep} supportEmail={null} onExpired={toLogin} onBack={toLogin} onSignedIn={() => finish("/")} />
      </AuthShell>
    );
  }

  return (
    <AuthShell icon={<MailCheck />} title={SIGN_UP_LINK_TEXT.heading} description={SIGN_UP_LINK_TEXT.description(username)}>
      {/* `method`: sent before the scripts load, the password must not end up in the address (#487). */}
      <form method="post" onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <Field id="password" label={SIGN_UP_LINK_TEXT.password}>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            maxLength={AUTH_LIMITS.passwordMax}
            required
            disabled={isPending}
            aria-invalid={!!error || undefined}
          />
        </Field>
        <p className="-mt-2 text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-tint-text hover:underline">
            {SIGN_UP_LINK_TEXT.forgot}
          </Link>
        </p>
        <div className="space-y-2">
          <Button type="submit" size="md" className="w-full" disabled={isPending}>
            {SIGN_UP_LINK_TEXT.action} {isPending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
          </Button>
          <Button type="button" size="md" variant="ghost" className="w-full" disabled={isPending} onClick={refuse}>
            {SIGN_UP_LINK_TEXT.refuse}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}
