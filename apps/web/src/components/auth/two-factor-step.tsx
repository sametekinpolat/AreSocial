"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { defaultCodeSource, type CodeSource } from "@aresocial/shared/two-factor";
import { TWO_FACTOR_LIMITS, type TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InlineAlert } from "@/components/ui/inline-alert";
import { TwoFactorCodeField } from "@/components/auth/two-factor-code-field";
import { loginTwoFactorAction, sendTwoFactorEmailCodeAction } from "@/actions/auth";
import { callAction } from "@/lib/call-action";

export type TwoFactorChallenge = { challenge: string; methods: TwoFactorMethodName[] };

/**
 * The code step of a sign-in (#349), after a correct password. When the
 * challenge is over (10 minutes, 5 wrong codes, a password change) it hands
 * the reason to `onExpired`, and the page asks for the password again.
 */
export function TwoFactorStep({
  challenge,
  methods,
  initialNotice = null,
  initialError = null,
  supportEmail,
  onExpired,
  onSignedIn,
  onBack,
}: TwoFactorChallenge & {
  /** From the code already emailed to accounts that use only email codes. */
  initialNotice?: string | null;
  initialError?: string | null;
  supportEmail: string | null;
  onExpired: (message: string) => void;
  onSignedIn: () => Promise<void>;
  onBack: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [source, setSource] = useState<CodeSource>(defaultCodeSource(methods));
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [helpOpen, setHelpOpen] = useState(false);

  function changeSource(next: CodeSource) {
    setSource(next);
    setCode("");
    setError(null);
    setNotice(null);
  }

  function emailCode() {
    changeSource("email");
    // eslint-disable-next-line no-restricted-syntax -- part of signing in, like the form below
    startTransition(async () => {
      const result = await callAction(() => sendTwoFactorEmailCodeAction(challenge));
      if ("message" in result) setNotice(result.message);
      else if ("expired" in result && result.expired) onExpired(result.error);
      else setError(result.error);
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("challenge", challenge);
    setError(null);
    setNotice(null);
    // eslint-disable-next-line no-restricted-syntax -- changes who is signed in: another page could open for the wrong account
    startTransition(async () => {
      const result = await callAction(() => loginTwoFactorAction(formData));
      if ("success" in result) return onSignedIn();
      if ("requestFailed" in result) return setError(result.error); // the code wasn't checked, so it stays
      if (result.expired) return onExpired(result.error);
      setError(result.error);
      setCode("");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-labelledby="two-factor-heading">
      <div>
        <h2 id="two-factor-heading" className="font-display text-lg font-semibold">
          Two-factor authentication
        </h2>
        <p className="mt-0.5 text-sm text-fg-muted">Your password is right. Enter a code to finish signing in.</p>
      </div>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      {notice && <InlineAlert tone="info">{notice}</InlineAlert>}

      <TwoFactorCodeField
        id="two-factor-code"
        methods={methods}
        source={source}
        onSourceChange={changeSource}
        onEmailCode={emailCode}
        value={code}
        onValueChange={setCode}
        disabled={isPending}
        autoFocus
      />

      <Checkbox
        id="remember-device"
        name="rememberDevice"
        label={`Remember this device for ${TWO_FACTOR_LIMITS.trustedDeviceDays} days`}
        hint="You'll only need your password here. Don't tick this on a shared computer."
        disabled={isPending}
      />

      <Button type="submit" size="md" disabled={isPending || !code.trim()} className="w-full">
        {isPending ? <Loader2 className="animate-spin" /> : null}
        Continue {!isPending && <ArrowRight />}
      </Button>

      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <Button type="button" variant="link" size="sm" className="px-0" onClick={onBack} disabled={isPending}>
          Back to password
        </Button>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="px-0"
          aria-expanded={helpOpen}
          aria-controls="two-factor-help"
          onClick={() => setHelpOpen((open) => !open)}
        >
          Lost access?
        </Button>
      </div>
      <div id="two-factor-help" hidden={!helpOpen} className="space-y-2 rounded-control bg-surface-2 p-3 text-sm text-fg-muted">
        <p>
          When you turned on two-factor authentication you got {TWO_FACTOR_LIMITS.recoveryCodeCount} recovery codes. Any unused one
          works here instead of a code: choose <strong className="text-fg">Use a recovery code</strong>.
        </p>
        {supportEmail && (
          <p>
            No recovery codes left? Write to{" "}
            <a href={`mailto:${supportEmail}`} className="font-semibold text-tint-text hover:underline">
              {supportEmail}
            </a>
            . We&apos;ll check who you are before we change anything.
          </p>
        )}
      </div>
    </form>
  );
}
