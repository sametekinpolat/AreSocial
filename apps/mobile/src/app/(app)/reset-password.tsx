import { useState } from "react";
import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CircleAlert, CircleCheck } from "lucide-react-native";
import { useQuery } from "@tanstack/react-query";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput, PasswordStrengthMeter } from "@/components/auth/password-input";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, EmptyState, Field, InlineAlert, Screen, Skeleton } from "@/components/ui";
import { usePasswordStrength } from "@/hooks/use-password-strength";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * The password reset link (`/reset-password?token=`), opened in the app
 * (#272). The link is checked first and only used up when the new password
 * is saved; saving signs out every session, this phone included, like the web.
 */
export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { status, forget } = useSession();
  const link = useQuery({
    queryKey: ["reset-link", token],
    queryFn: () => api.auth.emailLinks.checkReset(token!),
    enabled: !!token,
    retry: false,
    gcTime: 0,
    // Checked once: a failed check on return to the app would replace the form (#376).
    refetchOnWindowFocus: false,
  });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const min = link.data?.minLength ?? AUTH_LIMITS.passwordMin;
  const strength = usePasswordStrength(password, { min, userInputs: [link.data?.username, link.data?.email] });
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !pending;

  async function submit() {
    if (!token || !canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const result = await api.auth.emailLinks.resetPassword({ token, password, confirm });
      // Every session ended, this one too: forget it here without calling the server.
      if (status === "signed-in") await forget();
      setDone(result.message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  const header = <Stack.Screen options={{ title: "Reset password" }} />;

  if (done) {
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center">
          <EmptyState icon={CircleCheck} tone="success" title="Password changed" description={done} action={<Button onPress={() => router.replace("/login")}>Log in</Button>} />
        </View>
      </Screen>
    );
  }

  if (!token || link.isError) {
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center">
          <EmptyState
            icon={CircleAlert}
            tone="danger"
            title="That link didn't work"
            description={token ? errorMessage(link.error) : "This link is missing its token."}
            action={<Button onPress={() => router.replace("/forgot-password")}>Request a new link</Button>}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <AuthHeader title="Choose a new password" description="You'll use it to log in from now on. Every device will be signed out." />
      {link.isPending ? (
        <Skeleton className="h-48 w-full rounded-card" />
      ) : (
        <View className="gap-4">
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
          <Field label="New password" nativeID="new-password-label">
            <PasswordInput
              accessibilityLabelledBy="new-password-label"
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
          <Field label="Confirm password" nativeID="confirm-password-label" error={mismatch ? "Passwords don't match." : null}>
            <PasswordInput
              accessibilityLabelledBy="confirm-password-label"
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
          <Button block size="lg" loading={pending} disabled={!canSubmit} onPress={() => void submit()}>
            Save new password
          </Button>
        </View>
      )}
    </Screen>
  );
}
