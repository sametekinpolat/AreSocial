import { useRef, useState, type ComponentRef } from "react";
import { View, type TextInput } from "react-native";
import { Link, router } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput } from "@/components/auth/password-input";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Field, InlineAlert, Input, Screen, Text } from "@/components/ui";
import { isApiConfigured } from "@/lib/config";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";

/** Log in with email or username and password. */
export default function SignIn() {
  const { signIn, notice } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (!identifier.trim() || !password || pending) return;
    setError(null);
    setPending(true);
    try {
      await signIn(identifier.trim(), password);
    } catch (e) {
      if (isApiError(e, "EMAIL_NOT_VERIFIED") && identifier.includes("@")) {
        router.push({ pathname: "/check-email", params: { email: identifier.trim(), unverified: "1" } });
      } else {
        setError(errorMessage(e));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader title="Welcome back" description="Log in to catch up with your communities." />
      {!isApiConfigured && (
        <InlineAlert tone="warning">The app has no server address. Set EXPO_PUBLIC_API_URL in apps/mobile/.env.</InlineAlert>
      )}
      {notice && !error && <InlineAlert tone="warning">{notice}</InlineAlert>}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      <View className="gap-4">
        <Field label="Email or username" nativeID="identifier-label">
          <Input
            accessibilityLabelledBy="identifier-label"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            editable={!pending}
          />
        </Field>
        <Field label="Password" nativeID="password-label">
          <PasswordInput
            ref={passwordRef}
            accessibilityLabelledBy="password-label"
            value={password}
            onChangeText={setPassword}
            autoComplete="current-password"
            textContentType="password"
            maxLength={AUTH_LIMITS.passwordMax}
            returnKeyType="go"
            onSubmitEditing={submit}
            editable={!pending}
          />
        </Field>
        <Link href="/forgot-password" asChild>
          <Text variant="link" accessibilityRole="link" className="self-end">
            Forgot your password?
          </Text>
        </Link>
        <Button block size="lg" icon={ArrowRight} loading={pending} disabled={!identifier.trim() || !password} onPress={submit}>
          Log in
        </Button>
      </View>

      <View className="flex-row justify-center gap-1">
        <Text variant="muted">New here?</Text>
        <Link href="/register" asChild>
          <Text variant="link" accessibilityRole="link">
            Create an account
          </Text>
        </Link>
      </View>
      {__DEV__ && (
        <Link href="/styleguide" asChild>
          <Text variant="small" accessibilityRole="link" className="text-center">
            Open the styleguide
          </Text>
        </Link>
      )}
    </Screen>
  );
}
