import type { ComponentProps } from "react";
import { View } from "react-native";
import { CODE_SOURCE_TEXT, type CodeSource } from "@aresocial/shared/two-factor";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import { Button, Field, Input } from "@/components/ui";

/** Just the input: digits with the number pad and one-time-code autofill, or a recovery code. Paste works in both. */
export function CodeInput({ source, ...props }: ComponentProps<typeof Input> & { source: CodeSource }) {
  const digits = source !== "recovery";
  return (
    <Input
      keyboardType={digits ? "number-pad" : "default"}
      autoComplete={digits ? "one-time-code" : "off"}
      textContentType={digits ? "oneTimeCode" : "none"}
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
    />
  );
}

/**
 * The second step's code (#350), like the web's field: used when signing in
 * and when confirming a change in Settings, with links to use another kind
 * of code. "Email me a code" shows only for accounts that use email codes.
 */
export function TwoFactorCodeField({
  methods,
  source,
  onSourceChange,
  onEmailCode,
  value,
  onValueChange,
  onSubmit,
  disabled,
  autoFocus,
}: {
  methods: readonly TwoFactorMethodName[];
  source: CodeSource;
  onSourceChange: (source: CodeSource) => void;
  /** Sends a code; also "Send a new code". */
  onEmailCode: () => void;
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const { label, hint } = CODE_SOURCE_TEXT[source];
  return (
    <View className="gap-1">
      <Field label={label} hint={hint} nativeID="two-factor-code-label">
        <CodeInput
          // A new input per kind, so the keyboard changes with it.
          key={source}
          source={source}
          accessibilityLabelledBy="two-factor-code-label"
          accessibilityLabel={label}
          value={value}
          onChangeText={onValueChange}
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          editable={!disabled}
          autoFocus={autoFocus}
        />
      </Field>
      <View className="flex-row flex-wrap gap-x-5 gap-y-2">
        {source !== "totp" && methods.includes("totp") && (
          <Button variant="link" size="sm" className="px-0" disabled={disabled} onPress={() => onSourceChange("totp")}>
            Use your authenticator app
          </Button>
        )}
        {methods.includes("email") && (
          <Button variant="link" size="sm" className="px-0" disabled={disabled} onPress={onEmailCode}>
            {source === "email" ? "Send a new code" : "Email me a code"}
          </Button>
        )}
        {source !== "recovery" && (
          <Button variant="link" size="sm" className="px-0" disabled={disabled} onPress={() => onSourceChange("recovery")}>
            Use a recovery code
          </Button>
        )}
      </View>
    </View>
  );
}
