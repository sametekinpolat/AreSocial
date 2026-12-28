"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { resetPasswordAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

/** Sets a new password from an emailed reset link (#36). */
export function ResetPasswordForm({
  token,
  email,
  username,
  minLength,
}: {
  token: string;
  email: string | null;
  username: string | null;
  minLength: number;
}) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your password wasn't changed.");
  const [done, setDone] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const strength = usePasswordStrength(password, { min: minLength, userInputs: [username, email] });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    const formData = new FormData(e.currentTarget);

    send(async () => {
      const result = await callAction(() => resetPasswordAction(token, formData));
      if (result.ok) setDone(result.message);
      else setError(result.error);
    });
  }

  if (done) {
    return (
      <div className="space-y-4">
        <InlineAlert tone="success">{done}</InlineAlert>
        <Button asChild size="md" className="w-full">
          <Link href="/login">
            Log in <ArrowRight />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      {/* Lets password managers save the new password under the right account. */}
      <input type="text" name="username" autoComplete="username" value={email ?? username ?? ""} readOnly hidden />

      <Field id="password" label="New password">
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={minLength}
          maxLength={AUTH_LIMITS.passwordMax}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={isPending}
          autoFocus
          aria-describedby="password-strength"
        />
      </Field>
      <PasswordStrengthMeter id="password-strength" password={password} state={strength} min={minLength} />

      <Field id="confirm" label="Confirm password" error={mismatch ? "Passwords don't match yet." : undefined}>
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          disabled={isPending}
          aria-invalid={mismatch || undefined}
          aria-describedby={mismatch ? "confirm-error" : undefined}
        />
      </Field>

      <Button type="submit" size="md" disabled={!canSubmit} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" /> Saving…
          </>
        ) : (
          "Save new password"
        )}
      </Button>
    </form>
  );
}
