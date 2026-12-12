import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { UsernameField } from "@/components/auth/username-field";
import { AuthHeader } from "@/components/layout/auth-header";
import { OnboardingFooter } from "@/components/layout/onboarding-footer";
import { Button, Field, InlineAlert, Input, Screen } from "@/components/ui";
import { usernameBlocked, useUsernameAvailability } from "@/hooks/use-username-availability";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/**
 * For accounts with no username yet (`needsUsername`). Like the web, the
 * email must be confirmed: the server ends this session, and the user logs
 * in again after opening the link.
 */
export default function OnboardingDetails() {
  const { user, forget } = useSession();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const availability = useUsernameAvailability(username);
  const canSubmit = !!email.trim() && username.trim().length > 0 && !usernameBlocked(availability) && !pending;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const result = await api.me.completeOnboarding({ email: email.trim(), username: username.trim() });
      await forget();
      router.replace({ pathname: "/check-email", params: { email: result.email, sent: result.emailSent ? "1" : "0" } });
    } catch (e) {
      setError(errorMessage(e));
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader title="Almost there" description="Choose your username and confirm your email to finish setting up." />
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
        <Button block size="lg" loading={pending} disabled={!canSubmit} onPress={submit}>
          Continue
        </Button>
      </View>
      <OnboardingFooter />
    </Screen>
  );
}
