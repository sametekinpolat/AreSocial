import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { AuthHeader } from "@/components/layout/auth-header";
import { OnboardingFooter } from "@/components/layout/onboarding-footer";
import { Button, Field, InlineAlert, Screen } from "@/components/ui";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/** For accounts created with a temporary password (`mustSetPassword`). */
export default function SetPassword() {
  const { user, setOnboarding } = useSession();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const min = AUTH_LIMITS.provisionedPasswordMin;
  const strength = usePasswordStrength(password, { min, userInputs: [user?.username, user?.email, user?.name] });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !pending;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const { onboarding } = await api.me.setPassword({ password, confirm });
      setOnboarding(onboarding);
      if (!onboarding.complete) router.replace("/onboarding");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader
        title="Set your password"
        description="Your account was created with a temporary password. Choose a permanent one to continue."
      />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="gap-4">
        <Field label="New password" nativeID="password-label">
          <PasswordInput
            accessibilityLabelledBy="password-label"
            accessibilityLabel="New password"
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            editable={!pending}
          />
        </Field>
        <PasswordStrengthMeter password={password} state={strength} min={min} />
        <Field label="Confirm password" nativeID="confirm-label" error={mismatch ? "Passwords don't match." : null}>
          <PasswordInput
            accessibilityLabelledBy="confirm-label"
            accessibilityLabel="Confirm password"
            value={confirm}
            onChangeText={setConfirm}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            invalid={mismatch}
            editable={!pending}
          />
        </Field>
        <Button block size="lg" loading={pending} disabled={!canSubmit} onPress={submit}>
          Save password
        </Button>
      </View>
      <OnboardingFooter />
    </Screen>
  );
}
