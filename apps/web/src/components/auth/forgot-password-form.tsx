"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { requestPasswordResetAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";

/** Asks for the account's email and sends a reset link (#36). */
export function ForgotPasswordForm() {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your password reset wasn't requested.");
  const [sent, setSent] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    send(async () => {
      const result = await callAction(() => requestPasswordResetAction(formData));
      if (result.ok) setSent(result.message);
      else setError(result.error);
    });
  }

  if (sent) {
    return (
      <div className="space-y-3">
        <InlineAlert tone="success">{sent}</InlineAlert>
        <p className="text-sm text-fg-muted">
          The link works once and expires in an hour. Can&apos;t find it? Check spam, or try again in a few minutes.
        </p>
      </div>
    );
  }

  // `method`: sent before the scripts load, the email must not end up in the address (#487).
  return (
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      <Field id="email" label="Email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          required
          autoFocus
          disabled={isPending}
          aria-invalid={!!error || undefined}
        />
      </Field>

      <Button type="submit" size="md" disabled={isPending} className="w-full">
        {isPending ? (
          <>
            <Loader2 className="animate-spin" /> Sending…
          </>
        ) : (
          <>
            Send reset link <Send />
          </>
        )}
      </Button>
    </form>
  );
}
