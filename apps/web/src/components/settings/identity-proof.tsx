"use client";

import { useState } from "react";
import { defaultCodeSource, type CodeSource } from "@aresocial/shared/two-factor";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { emailTwoFactorCodeAction } from "@/actions/two-factor";
import { callAction } from "@/lib/call-action";
import { PasswordInput } from "@/components/auth/password-input";
import { TwoFactorCodeField } from "@/components/auth/two-factor-code-field";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useSend } from "@/hooks/use-send";

/**
 * The password, and a code when 2FA is on (`methods` isn't empty): what the
 * server's `confirmIdentity` asks for before a change that could cost the
 * owner the account. Show the fields with IdentityProofFields.
 */
export function useIdentityProof(methods: TwoFactorMethodName[]) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // Not the default until it's picked: 2FA may be turned on while the page is open.
  const [picked, setSource] = useState<CodeSource | null>(null);
  return {
    methods,
    password,
    setPassword,
    code,
    setCode,
    source: picked ?? defaultCodeSource(methods),
    setSource,
    ready: password !== "" && (methods.length === 0 || code.trim() !== ""),
    reset() {
      setPassword("");
      setCode("");
      setSource(null);
    },
  };
}

export function IdentityProofFields({
  id,
  proof,
  disabled,
  onChange,
}: {
  /** Prefix for the fields' ids. */
  id: string;
  proof: ReturnType<typeof useIdentityProof>;
  disabled?: boolean;
  /** Another kind of code was picked or sent, so an earlier error no longer applies. */
  onChange?: () => void;
}) {
  const [sending, send] = useSend();
  const [sent, setSent] = useState<{ tone: "info" | "danger"; text: string } | null>(null);
  const busy = disabled || sending;

  function changeSource(next: CodeSource) {
    proof.setSource(next);
    proof.setCode("");
    setSent(null);
    onChange?.();
  }

  function emailCode() {
    changeSource("email");
    send(async () => {
      const result = await callAction(() => emailTwoFactorCodeAction());
      setSent("error" in result ? { tone: "danger", text: result.error } : { tone: "info", text: result.success });
    });
  }

  return (
    <>
      <Field id={`${id}-password`} label="Your password">
        <PasswordInput
          id={`${id}-password`}
          autoComplete="current-password"
          required
          value={proof.password}
          onChange={(e) => proof.setPassword(e.target.value)}
          disabled={busy}
        />
      </Field>
      {proof.methods.length > 0 && (
        <>
          {sent && <InlineAlert tone={sent.tone}>{sent.text}</InlineAlert>}
          <TwoFactorCodeField
            id={`${id}-code`}
            methods={proof.methods}
            source={proof.source}
            onSourceChange={changeSource}
            onEmailCode={emailCode}
            value={proof.code}
            onValueChange={proof.setCode}
            disabled={busy}
          />
        </>
      )}
    </>
  );
}
