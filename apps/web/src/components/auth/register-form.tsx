"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { UsernameField, usernameBlocked, useUsernameAvailability } from "@/components/auth/username-field";
import { UniversityEmailField, emailBlocked, emailFieldState } from "@/components/auth/university-email-field";
import { registerAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { savePendingEmail } from "@/lib/pending-email";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PLATFORM_UPDATE_EMAILS_COPY, SIGN_UP_AGREEMENTS, type AgreementCopy } from "@aresocial/shared/legal";
import type { UniversityConfig } from "@aresocial/shared/university";

/**
 * Sign-up (#274): a university email and a password. Providers never create
 * accounts, so there are no GitHub or Microsoft buttons here; they are linked
 * from Settings after signing up. `config` lists the allowed domains.
 */
export function RegisterForm({ config }: { config: UniversityConfig }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const mounted = useMountedRef();
  const [error, setError] = useFormError("Your account wasn't created.");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acknowledgePrivacy, setAcknowledgePrivacy] = useState(false);
  // The agreement errors show once someone tries to submit without them.
  const [triedSubmit, setTriedSubmit] = useState(false);
  const availability = useUsernameAvailability(username);
  const emailState = emailFieldState(email, config);

  const strength = usePasswordStrength(password, { userInputs: [username, email] });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = !usernameBlocked(availability) && !emailBlocked(emailState) && strength.acceptable && confirm === password && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    setTriedSubmit(true);
    if (!acceptTerms || !acknowledgePrivacy) return;
    setError(null);
    const formData = new FormData(e.currentTarget);

    send(async () => {
      const result = await callAction(() => registerAction(formData));
      if ("requestFailed" in result) return setError(result.error);
      // An account can exist even when the email failed to send; the verify
      // screen lets people resend, so go there whenever we know the address.
      if (result?.email) {
        if (!mounted.current) return; // another page is open
        savePendingEmail("verify", result.email);
        // `signup=1`: this browser holds the sign-up proof, so the page can
        // notice the email being verified (#306).
        router.push(`/verify-email?signup=1${result.error ? "&sent=0" : ""}`);
      } else if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <UsernameField value={username} onChange={setUsername} status={availability} disabled={isPending} />

        <UniversityEmailField value={email} onChange={setEmail} state={emailState} config={config} disabled={isPending} />

        <Field id="password" label="Password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={AUTH_LIMITS.passwordMin}
            maxLength={AUTH_LIMITS.passwordMax}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
            aria-describedby="password-strength"
          />
        </Field>
        <PasswordStrengthMeter id="password-strength" password={password} state={strength} />

        <Field id="confirmPassword" label="Confirm password" error={mismatch ? "Passwords don't match yet." : undefined}>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={isPending}
            aria-invalid={mismatch || undefined}
            aria-describedby={mismatch ? "confirmPassword-error" : undefined}
          />
        </Field>

        <div className="space-y-3 pt-1">
          <Checkbox
            id="acceptTerms"
            name="acceptTerms"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            disabled={isPending}
            label={<AgreementLabel copy={SIGN_UP_AGREEMENTS.acceptTerms} />}
            error={triedSubmit && !acceptTerms ? SIGN_UP_AGREEMENTS.acceptTerms.missing : undefined}
          />
          <Checkbox
            id="acknowledgePrivacy"
            name="acknowledgePrivacy"
            checked={acknowledgePrivacy}
            onChange={(e) => setAcknowledgePrivacy(e.target.checked)}
            disabled={isPending}
            label={<AgreementLabel copy={SIGN_UP_AGREEMENTS.acknowledgePrivacy} />}
            error={triedSubmit && !acknowledgePrivacy ? SIGN_UP_AGREEMENTS.acknowledgePrivacy.missing : undefined}
          />
          <Checkbox
            id="platformUpdateEmails"
            name="platformUpdateEmails"
            disabled={isPending}
            label={PLATFORM_UPDATE_EMAILS_COPY.label}
            hint={PLATFORM_UPDATE_EMAILS_COPY.hint}
          />
        </div>

        <Button type="submit" size="md" disabled={!canSubmit} className="w-full">
          {isPending ? (
            <>
              <Loader2 className="animate-spin" /> Creating your account…
            </>
          ) : (
            <>
              Create account <ArrowRight />
            </>
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-fg-subtle">
        {"We'll send a link to confirm the address. You can connect GitHub or Microsoft in Settings afterwards."}
      </p>
    </div>
  );
}

/** "I agree to the Terms of Service", with the page opened in a new tab so the form keeps its input. */
function AgreementLabel({ copy }: { copy: AgreementCopy }) {
  return (
    <>
      {copy.before}
      <a href={`/${copy.slug}`} target="_blank" rel="noopener">
        {copy.link}
      </a>
    </>
  );
}
