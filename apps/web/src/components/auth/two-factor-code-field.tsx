"use client";

import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { TWO_FACTOR_LIMITS } from "@aresocial/shared/validations/two-factor";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Where the code being typed comes from. Recovery codes always work too. */
export type CodeSource = TwoFactorMethodName | "recovery";

/** The authenticator app when the account has it, else email. */
export const defaultCodeSource = (methods: TwoFactorMethodName[]): CodeSource => (methods.includes("totp") ? "totp" : "email");

const TEXT: Record<CodeSource, { label: string; hint: string }> = {
  totp: { label: "Authenticator code", hint: `The ${TWO_FACTOR_LIMITS.codeDigits}-digit code your authenticator app shows now.` },
  email: {
    label: "Code from your email",
    hint: `${TWO_FACTOR_LIMITS.codeDigits} digits. It works for ${TWO_FACTOR_LIMITS.emailCodeMinutes} minutes; only the newest one counts.`,
  },
  recovery: { label: "Recovery code", hint: "One of the codes you saved, like k7m2p-x9q4w. Each works once." },
};

/** Just the input: digits with the phone's number pad and one-time-code autofill, or a recovery code. */
export function CodeInput({ source, ...props }: Omit<React.ComponentProps<typeof Input>, "type"> & { source: CodeSource }) {
  const digits = source !== "recovery";
  return (
    <Input
      name="code"
      type="text"
      inputMode={digits ? "numeric" : "text"}
      autoComplete={digits ? "one-time-code" : "off"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      required
      {...props}
    />
  );
}

/**
 * The second step's code (#349), used when signing in and when confirming a
 * change in Settings: the field, and links to use another kind of code.
 * "Email me a code" shows only for accounts that use email codes.
 */
export function TwoFactorCodeField({
  id,
  methods,
  source,
  onSourceChange,
  onEmailCode,
  value,
  onValueChange,
  error,
  disabled,
  autoFocus,
}: {
  id: string;
  methods: TwoFactorMethodName[];
  source: CodeSource;
  onSourceChange: (source: CodeSource) => void;
  /** Sends a code; also asked for again with "Send a new code". */
  onEmailCode: () => void;
  value: string;
  onValueChange: (value: string) => void;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Field id={id} label={TEXT[source].label} hint={TEXT[source].hint} error={error ?? undefined}>
        <CodeInput
          // A new input per kind, so the phone's keyboard changes with it.
          key={source}
          id={id}
          source={source}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      </Field>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {source !== "totp" && methods.includes("totp") && (
          <Button type="button" variant="link" size="sm" className="px-0" onClick={() => onSourceChange("totp")} disabled={disabled}>
            Use your authenticator app
          </Button>
        )}
        {methods.includes("email") && (
          <Button type="button" variant="link" size="sm" className="px-0" onClick={onEmailCode} disabled={disabled}>
            {source === "email" ? "Send a new code" : "Email me a code"}
          </Button>
        )}
        {source !== "recovery" && (
          <Button type="button" variant="link" size="sm" className="px-0" onClick={() => onSourceChange("recovery")} disabled={disabled}>
            Use a recovery code
          </Button>
        )}
      </div>
    </div>
  );
}
