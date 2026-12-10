"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { setPasswordAction } from "@/actions/auth";
import { AUTH_LIMITS } from "@/lib/validations/auth";

const MIN = AUTH_LIMITS.provisionedPasswordMin;

export default function SetPasswordPage() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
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

    startTransition(async () => {
      const result = await setPasswordAction(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      // Clear mustSetPassword from the JWT. If that fails, sign out so the next
      // sign-in gets a fresh token — otherwise the route guard would loop.
      try {
        await update({ mustSetPassword: false });
        router.replace("/");
      } catch {
        await signOut({ callbackUrl: "/login" });
      }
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
            disabled={isPending}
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
            "Save password"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
