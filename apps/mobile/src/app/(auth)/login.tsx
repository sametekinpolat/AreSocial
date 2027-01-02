import { useRef, useState, type ComponentRef } from "react";
import { View, type TextInput } from "react-native";
import { Link, router, useLocalSearchParams } from "expo-router";
import { ArrowRight } from "lucide-react-native";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { LegalLinks } from "@/components/auth/legal-links";
import { PasswordInput } from "@/components/auth/password-input";
import { WebsiteSignInNote } from "@/components/auth/website-sign-in-note";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, Field, InlineAlert, Input, Screen, Text } from "@/components/ui";
import { isApiConfigured } from "@/lib/config";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";

/** Log in with email or username and password. */
export default function SignIn() {
  const { signIn, notice, secondStepEnded } = useSession();
  // From "check your email" once the email is verified (#306): only the password is left.
  const params = useLocalSearchParams<{ email?: string; verified?: string }>();
  const verified = params.verified === "1";
  const [identifier, setIdentifier] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (!identifier.trim() || !password || pending) return;
    setError(null);
    setPending(true);
    try {
      if ((await signIn(identifier.trim(), password)) === "two_factor") {
        // Not kept while the code screen is open: coming back asks for it again.
        setPassword("");
        router.push("/two-factor");
      }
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
      {secondStepEnded && !error && <InlineAlert tone="danger">{secondStepEnded}</InlineAlert>}
      {notice && !error && !secondStepEnded && <InlineAlert tone="warning" announce>{notice}</InlineAlert>}
      {verified && !notice && !error && !secondStepEnded && <InlineAlert tone="success" announce>Your email is verified. Log in to continue.</InlineAlert>}
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      <View className="gap-4">
        <Field label="Email or username" nativeID="identifier-label">
          <Input
            accessibilityLabelledBy="identifier-label"
            accessibilityLabel="Email or username"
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
            accessibilityLabel="Password"
            value={password}
            onChangeText={setPassword}
            autoComplete="current-password"
            textContentType="password"
            maxLength={AUTH_LIMITS.passwordMax}
            returnKeyType="go"
            onSubmitEditing={submit}
            autoFocus={!!params.email}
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
      <WebsiteSignInNote />
      <LegalLinks />
    </Screen>
  );
}
