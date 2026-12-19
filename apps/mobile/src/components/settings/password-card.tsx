import { useState } from "react";
import { View } from "react-native";
import { KeyRound } from "lucide-react-native";
import type { MySettingsResponse } from "@aresocial/shared/api";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { Button, Field, InlineAlert, SectionCard, useToast } from "@/components/ui";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { usePasswordActions } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";

/**
 * Settings → Account → Password (#269), like the web's card: change it with
 * the current one, or set one on an account that signs in only with a
 * linked account. A change signs out every other device; this phone stays
 * signed in.
 */
export function PasswordCard({ settings }: { settings: MySettingsResponse }) {
  const toast = useToast();
  const { change, add } = usePasswordActions();
  const adding = !settings.hasPassword;
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const strength = usePasswordStrength(password, { userInputs: [settings.username, settings.email, settings.name] });
  const pending = change.isPending || add.isPending;
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = (adding || current.length > 0) && strength.acceptable && confirm === password && !pending;

  function done(message: string) {
    setError(null);
    setCurrent("");
    setPassword("");
    setConfirm("");
    toast(message, "success");
  }

  function submit() {
    if (!canSubmit) return;
    const callbacks = { onSuccess: (r: { message: string }) => done(r.message), onError: (e: unknown) => setError(errorMessage(e)) };
    if (adding) add.mutate({ password, confirm }, callbacks);
    else change.mutate({ currentPassword: current, password, confirm }, callbacks);
  }

  return (
    <SectionCard
      icon={KeyRound}
      title={adding ? "Set a password" : "Password"}
      description={
        adding
          ? "You sign in with a linked account. A password lets you sign in with your email or username too."
          : "Confirm your current password to set a new one. Every other device will be signed out; this phone stays signed in."
      }
    >
      <View className="gap-4">
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        {!adding && (
          <Field label="Current password" nativeID="current-password-label">
            <PasswordInput
              accessibilityLabelledBy="current-password-label"
              accessibilityLabel="Current password"
              value={current}
              onChangeText={setCurrent}
              autoComplete="current-password"
              textContentType="password"
              maxLength={AUTH_LIMITS.passwordMax}
              editable={!pending}
            />
          </Field>
        )}
        <Field label={adding ? "Password" : "New password"} nativeID="new-password-label">
          <PasswordInput
            accessibilityLabelledBy="new-password-label"
            accessibilityLabel={adding ? "Password" : "New password"}
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            editable={!pending}
          />
        </Field>
        <PasswordStrengthMeter password={password} state={strength} />
        <Field
          label={adding ? "Confirm password" : "Confirm new password"}
          nativeID="confirm-password-label"
          error={mismatch ? "Passwords don't match yet." : null}
        >
          <PasswordInput
            accessibilityLabelledBy="confirm-password-label"
            accessibilityLabel={adding ? "Confirm password" : "Confirm new password"}
            value={confirm}
            onChangeText={setConfirm}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            invalid={mismatch}
            editable={!pending}
          />
        </Field>
        <View className="flex-row justify-end">
          <Button size="sm" loading={pending} disabled={!canSubmit} onPress={submit}>
            {adding ? "Set password" : "Change password"}
          </Button>
        </View>
      </View>
    </SectionCard>
  );
}
