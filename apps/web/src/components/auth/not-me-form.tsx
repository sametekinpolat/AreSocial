"use client";

import { useState, useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { confirmNotMeAction } from "@/actions/auth";
import type { NotMeLink } from "@/lib/services/not-me";

const istanbulTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" });

/** The confirmation step of "This wasn't me" (#266). */
export function NotMeForm({ token, signIn }: { token: string; signIn: NotMeLink }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await confirmNotMeAction(token);
      if (result.ok) setDone(true);
      else setError(result.error);
    });
  }

  if (done) {
    return (
      <div className="space-y-3 text-sm">
        <InlineAlert tone="success">Every session on your account is signed out, on the web and in the app.</InlineAlert>
        <p>
          <strong>Now reset your password.</strong> We sent a reset link to your account&apos;s email address. Choose a
          password you don&apos;t use anywhere else.
        </p>
        <p>
          Once you&apos;re back in, check <strong>Settings → Account</strong>: make sure the email address is yours and
          remove any linked sign-in (such as GitHub) you don&apos;t recognise.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line p-3 text-sm">
        <p className="font-semibold">{signIn.label}</p>
        <p className="text-fg-muted">{signIn.origin}</p>
        <p className="text-fg-muted">{istanbulTime(signIn.signedInAt)} (Istanbul time)</p>
      </div>
      <p className="text-sm text-fg-muted">
        This signs your account out everywhere, including this sign-in, and emails you a link to choose a new
        password.
      </p>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <Button size="md" variant="danger" className="w-full" onClick={confirm} disabled={isPending}>
        {isPending ? <Loader2 className="animate-spin" /> : <LogOut />}
        Sign out everywhere
      </Button>
    </div>
  );
}
