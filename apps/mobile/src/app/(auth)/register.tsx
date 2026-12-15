import { useState } from "react";
import { View } from "react-native";
import { Link, router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { UsernameField } from "@/components/auth/username-field";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Field, InlineAlert, Input, Screen, Text } from "@/components/ui";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { usernameBlocked, useUsernameAvailability } from "@/hooks/use-username-availability";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

/** Create an account: username, email, password. Then verify the email and log in. */
export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const availability = useUsernameAvailability(username);
  const strength = usePasswordStrength(password, { userInputs: [username, email] });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = !usernameBlocked(availability) && !!email.trim() && strength.acceptable && confirm === password && !pending;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const result = await api.auth.register({ email: email.trim(), username: username.trim(), password, confirmPassword: confirm });
      router.replace({ pathname: "/check-email", params: { email: result.email, sent: result.emailSent ? "1" : "0" } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader title="Join AreSocial" description="Pick a name, confirm your email, and you're in." />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="gap-4">
        <UsernameField value={username} onChange={setUsername} status={availability} disabled={pending} />
        <Field label="Email" nativeID="email-label" hint="We'll send a link to confirm it's you.">
          <Input
            accessibilityLabelledBy="email-label"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            editable={!pending}
          />
        </Field>
        <Field label="Password" nativeID="password-label">
          <PasswordInput
            accessibilityLabelledBy="password-label"
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            editable={!pending}
          />
        </Field>
        <PasswordStrengthMeter password={password} state={strength} />
        <Field label="Confirm password" nativeID="confirm-label" error={mismatch ? "Passwords don't match." : null}>
          <PasswordInput
            accessibilityLabelledBy="confirm-label"
            value={confirm}
            onChangeText={setConfirm}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={AUTH_LIMITS.passwordMax}
            invalid={mismatch}
            editable={!pending}
          />
        </Field>
        <Button block size="lg" icon={ArrowRight} loading={pending} disabled={!canSubmit} onPress={submit}>
          Create account
        </Button>
      </View>
      <View className="flex-row justify-center gap-1">
        <Text variant="muted">Already have an account?</Text>
        <Link href="/login" replace asChild>
          <Text variant="link" accessibilityRole="link">
            Log in
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
