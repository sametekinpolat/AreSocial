"use client";

import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { UsernameField, usernameBlocked, useUsernameAvailability } from "@/components/auth/username-field";
import { completeOnboardingAction } from "@/actions/auth";

/** Finish a GitHub sign-up: choose a username and confirm the email. */
export function OnboardingForm({ email }: { email: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const availability = useUsernameAvailability(username);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (usernameBlocked(availability)) return;
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await completeOnboardingAction(formData);
      // `in` keeps this independent of how TypeScript reduces the action's inferred union.
      if (result && "email" in result && result.email) {
        // Email must be confirmed before the next sign-in.
        await signOut({
          callbackUrl: `/verify-email?email=${encodeURIComponent(result.email)}${result.error ? "&sent=0" : ""}`,
        });
      } else if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      <UsernameField value={username} onChange={setUsername} status={availability} disabled={isPending} />

      <Field id="email" label="Email" hint="We'll send a link to confirm it.">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={email}
          required
          disabled={isPending}
        />
      </Field>

      <Button type="submit" size="md" disabled={isPending || usernameBlocked(availability)} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" /> Finishing up…
          </>
        ) : (
          <>
            Finish sign-up <ArrowRight />
          </>
        )}
      </Button>
    </form>
  );
}
