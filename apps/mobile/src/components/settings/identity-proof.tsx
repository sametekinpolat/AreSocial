import { useState } from "react";
import { defaultCodeSource, type CodeSource } from "@aresocial/shared/two-factor";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { PasswordInput } from "@/components/auth/password-input";
import { TwoFactorCodeField } from "@/components/auth/two-factor-code-field";
import { Field, InlineAlert } from "@/components/ui";
import { useTwoFactorActions } from "@/hooks/use-two-factor";
import { errorMessage } from "@/lib/errors";

/**
 * The password, and a code when 2FA is on (`methods` isn't empty), like the
 * web's: what the server asks for before a change that could cost the owner
 * the account. Show the fields with IdentityProofFields.
 */
export function useIdentityProof(methods: readonly TwoFactorMethodName[]) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // Not the default until it's picked: the methods can still be loading.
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
  onSubmit,
}: {
  /** Prefix for the password label's id. */
  id: string;
  proof: ReturnType<typeof useIdentityProof>;
  disabled?: boolean;
  /** Another kind of code was picked or sent, so an earlier error no longer applies. */
  onChange?: () => void;
  onSubmit: () => void;
}) {
  const { emailCode } = useTwoFactorActions();
  const busy = disabled || emailCode.isPending;
  const needsCode = proof.methods.length > 0;

  function changeSource(next: CodeSource) {
    proof.setSource(next);
    proof.setCode("");
    emailCode.reset();
    onChange?.();
  }

  return (
    <>
      <Field label="Your password" nativeID={`${id}-password-label`}>
        <PasswordInput
          accessibilityLabelledBy={`${id}-password-label`}
          accessibilityLabel="Your password"
          value={proof.password}
          onChangeText={proof.setPassword}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType={needsCode ? "next" : "go"}
          onSubmitEditing={needsCode ? undefined : onSubmit}
          editable={!busy}
        />
      </Field>
      {needsCode && (
        <>
          {emailCode.data && <InlineAlert tone="tint" announce>{emailCode.data.message}</InlineAlert>}
          {emailCode.isError && <InlineAlert tone="danger">{errorMessage(emailCode.error)}</InlineAlert>}
          <TwoFactorCodeField
            methods={proof.methods}
            source={proof.source}
            onSourceChange={changeSource}
            onEmailCode={() => {
              changeSource("email");
              emailCode.mutate();
            }}
            value={proof.code}
            onValueChange={proof.setCode}
            onSubmit={onSubmit}
            disabled={busy}
          />
        </>
      )}
    </>
  );
}
