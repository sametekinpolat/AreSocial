"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Ban, Check, CircleAlert, CircleCheck, GraduationCap, Loader2, MailCheck } from "lucide-react";
import { EMAIL_LINK_TEXT, emailLinkText, type EmailLinkDetails } from "@aresocial/shared/email-links";
import { AuthShell } from "@/components/auth/auth-shell";
import { SessionRefresh } from "@/components/settings/session-refresh";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { loginHref } from "@/lib/auth-redirect";
import { callAction } from "@/lib/call-action";
import type { ActionState } from "@/lib/services/result";

type LinkAction = (token: string) => Promise<ActionState>;

/**
 * The confirm step of an emailed link (#393): what it would change, and
 * buttons that do it or refuse it. The outcome is kept here, because the
 * page re-renders with a used link once an action succeeds.
 */
export function EmailLinkConfirm({
  link,
  token,
  path,
  signedIn,
  confirmAction,
  refuseAction,
}: {
  link: { ok: true; data: EmailLinkDetails } | { ok: false; error: string };
  token: string;
  /** This page, to come back to after logging in. */
  path: "/confirm-email" | "/verify-staff";
  signedIn: boolean;
  confirmAction: LinkAction;
  refuseAction: LinkAction;
}) {
  const [isPending, send] = useSend();
  const [error, setError] = useFormError("Your email address wasn't confirmed.");
  const [outcome, setOutcome] = useState<{ confirmed: boolean; heading: string; text: string } | null>(null);

  const next = (
    <Button asChild size="md" className="w-full">
      <Link href={signedIn ? "/settings/account" : "/login"}>
        {signedIn ? "Back to settings" : "Log in"} <ArrowRight />
      </Link>
    </Button>
  );

  if (outcome) {
    return (
      <AuthShell
        icon={outcome.confirmed ? <CircleCheck /> : <Ban />}
        iconTone={outcome.confirmed ? "success" : "tint"}
        title={outcome.heading}
        description={outcome.text}
      >
        {outcome.confirmed && <SessionRefresh />}
        {(outcome.confirmed || signedIn) && next}
      </AuthShell>
    );
  }

  if (!link.ok) {
    return (
      <AuthShell icon={<CircleAlert />} iconTone="danger" title={EMAIL_LINK_TEXT.badHeading} description={link.error}>
        {next}
      </AuthShell>
    );
  }

  const { username, yours, kind } = link.data;
  const text = emailLinkText(link.data);

  function run(action: LinkAction, done: NonNullable<typeof outcome>) {
    setError(null);
    send(async () => {
      const result = await callAction(() => action(token));
      if (result.error) setError(result.error);
      else setOutcome(done);
    });
  }

  return (
    <AuthShell icon={kind === "staff" ? <GraduationCap /> : <MailCheck />} title={text.heading} description={text.description}>
      <div className="space-y-4">
        <dl className="space-y-2 rounded-lg border border-line p-3 text-sm">
          {text.rows.map((row) => (
            <div key={row.label}>
              <dt className="text-fg-muted">{row.label}</dt>
              <dd className="font-semibold [overflow-wrap:anywhere]">{row.value}</dd>
            </div>
          ))}
        </dl>
        {signedIn && !yours && <InlineAlert>{EMAIL_LINK_TEXT.otherAccount(username)}</InlineAlert>}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        <div className="space-y-2">
          {yours && (
            <Button
              size="md"
              className="w-full"
              disabled={isPending}
              onClick={() => run(confirmAction, { confirmed: true, heading: text.doneHeading, text: text.done })}
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Check />}
              {text.action}
            </Button>
          )}
          {!signedIn && (
            <Button asChild size="md" className="w-full">
              <Link href={loginHref(`${path}?token=${encodeURIComponent(token)}`)}>
                {EMAIL_LINK_TEXT.logIn(username)} <ArrowRight />
              </Link>
            </Button>
          )}
          <Button
            size="md"
            variant="ghost"
            className="w-full"
            disabled={isPending}
            onClick={() =>
              run(refuseAction, { confirmed: false, heading: EMAIL_LINK_TEXT.refusedHeading, text: EMAIL_LINK_TEXT.refused })
            }
          >
            {EMAIL_LINK_TEXT.refuse}
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
