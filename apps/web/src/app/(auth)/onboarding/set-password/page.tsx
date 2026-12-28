"use client";

import { useState, useTransition } from "react";
import { signOut, useSession } from "next-auth/react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { setPasswordAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

const MIN = AUTH_LIMITS.provisionedPasswordMin;

export default function SetPasswordPage() {
  const { data: session, update } = useSession();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  /** The password is saved, but the last step failed: only that step runs again (#370). */
  const [saved, setSaved] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const strength = usePasswordStrength(password, {
    min: MIN,
    userInputs: [session?.user?.username, session?.user?.email, session?.user?.name],
  });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !isPending;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    const formData = new FormData(e.currentTarget);

    // eslint-disable-next-line no-restricted-syntax -- changes who is signed in: another page could open for the wrong account
    startTransition(async () => {
      if (!saved) {
        const result = await callAction(() => setPasswordAction(formData));
        if (result?.error) {
          setError(result.error);
          return;
        }
      }
      // Clear mustSetPassword from the JWT: update() re-reads the account
      // (session-version.ts), which setPasswordAction has just changed; the
      // payload itself is ignored (#198). update() never throws: it returns
      // null (or nothing while the session is still loading) on failure. Then
      // sign out so the next sign-in gets a fresh token, or the route guard
      // would send the user back here.
      const updated = await update({});
      if (!updated?.user || updated.user.mustSetPassword) {
        const failed = await callAction(() => signOut({ callbackUrl: "/login" }));
        if (failed) {
          setSaved(true);
          setError(`Your new password is saved. ${failed.error}`);
        }
        return;
      }
      // Full page load, not router.replace: while the token still required a
      // new password, the client router saved "/" as a redirect to this page,
      // and a soft navigation would reuse it (#134).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
      window.location.assign("/");
    });
  }

  return (
    <AuthShell
      icon={<KeyRound />}
      title="Set your password"
      description="Your account was created with a temporary password. Choose a permanent one to continue."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}

        <Field id="password" label="New password">
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={MIN}
            maxLength={AUTH_LIMITS.passwordMax}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending || saved}
            autoFocus
            aria-describedby="password-strength"
          />
        </Field>
        <PasswordStrengthMeter id="password-strength" password={password} state={strength} min={MIN} />

        <Field id="confirm" label="Confirm password" error={mismatch ? "Passwords don't match yet." : undefined}>
          <PasswordInput
            id="confirm"
            name="confirm"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={isPending || saved}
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
            saved ? "Continue" : "Save password"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
