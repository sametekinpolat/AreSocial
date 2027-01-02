import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Mail } from "lucide-react-native";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Field, InlineAlert, Input, Screen } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

/** Ask for a reset link. The link opens the app (reset-password.tsx), or the website when the app can't open it. */
export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    if (!email.trim() || pending) return;
    setError(null);
    setPending(true);
    try {
      setSent((await api.auth.forgotPassword(email.trim())).message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader
        title="Forgot your password?"
        description="Enter the email you signed up with and we'll send you a link to choose a new one."
      />
      {sent && <InlineAlert tone="success" announce>{sent}</InlineAlert>}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="gap-4">
        <Field label="Email" nativeID="email-label">
          <Input
            accessibilityLabelledBy="email-label"
            accessibilityLabel="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={submit}
            editable={!pending}
          />
        </Field>
        <Button block size="lg" icon={Mail} loading={pending} disabled={!email.trim()} onPress={submit}>
          Send reset link
        </Button>
        <Button block variant="ghost" onPress={() => router.back()}>
          Back to log in
        </Button>
      </View>
    </Screen>
  );
}
