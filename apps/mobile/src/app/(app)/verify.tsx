import { useState } from "react";
import { View } from "react-native";
import { Link, Stack, router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ban, CircleAlert, CircleCheck, MailCheck } from "lucide-react-native";
import { EMAIL_LINK_TEXT, SIGN_UP_LINK_TEXT } from "@aresocial/shared/email-links";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { PasswordInput } from "@/components/auth/password-input";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, EmptyState, Field, InlineAlert, Screen, Skeleton, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { signupProofStore } from "@/lib/signup-proof";
import { useSession } from "@/providers/session";

type Outcome = { kind: "verified" | "refused"; message: string; email?: string };

/**
 * The sign-up verification link (`/verify?token=`), opened in the app (#272).
 * It first shows which account the link is for (#397). On the phone that
 * registered, one press verifies and signs in with the stored proof (#306),
 * like the web's same browser (#155). Anywhere else it asks for the account's
 * password, and whoever didn't sign up can cancel the sign-up.
 */
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const session = useSession();
  const link = useQuery({
    queryKey: ["sign-up-link", token],
    queryFn: async () => api.auth.emailLinks.checkSignUp(token!, (await signupProofStore.get())?.proof),
    enabled: !!token,
    retry: false,
    gcTime: 0,
    // Checked once: a failed check on return to the app would replace the form (#376).
    refetchOnWindowFocus: false,
  });
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"verify" | "refuse" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const header = <Stack.Screen options={{ title: SIGN_UP_LINK_TEXT.heading }} />;
  const logIn = (email?: string) => (
    <Button onPress={() => router.replace(email ? { pathname: "/login", params: { email, verified: "1" } } : "/login")}>Log in</Button>
  );

  async function run(which: "verify" | "refuse", action: () => Promise<void>) {
    if (pending) return;
    setError(null);
    setPending(which);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(null);
    }
  }

  const continueHere = () =>
    run("verify", async () => {
      const proof = (await signupProofStore.get())?.proof ?? "";
      const result = await api.auth.emailLinks.verifyEmail(token!, { proof, ...session.device() });
      if (result.status !== "signed_in") return;
      await session.adoptSignIn(result);
      // Onboarding, when unfinished, replaces every screen by itself.
      if (result.onboarding.complete) router.replace("/");
    });

  const verifyWithPassword = () =>
    run("verify", async () => {
      if (!password) return;
      const result = await api.auth.emailLinks.verifyEmail(token!, { password });
      if (result.status !== "verified") return;
      try {
        const next = await session.signIn(result.email, password);
        setPassword("");
        if (next === "two_factor") router.push("/two-factor");
        else router.replace("/");
      } catch {
        // Verified all the same: the login screen takes it from here.
        setOutcome({ kind: "verified", message: result.message, email: result.email });
      }
    });

  const refuse = () =>
    run("refuse", async () => {
      await api.auth.emailLinks.refuseSignUp(token!);
      setOutcome({ kind: "refused", message: SIGN_UP_LINK_TEXT.refused });
    });

  if (!token || link.isError || outcome || link.data?.verified) {
    const bad = !token || (link.isError && !outcome);
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center">
          {bad ? (
            <EmptyState
              icon={CircleAlert}
              tone="danger"
              title={EMAIL_LINK_TEXT.badHeading}
              description={token ? errorMessage(link.error) : EMAIL_LINK_TEXT.missingToken}
              action={logIn()}
            />
          ) : outcome?.kind === "refused" ? (
            <EmptyState icon={Ban} tone="tint" title={SIGN_UP_LINK_TEXT.refusedHeading} description={outcome.message} />
          ) : (
            <EmptyState
              icon={CircleCheck}
              tone="success"
              title={SIGN_UP_LINK_TEXT.verifiedHeading}
              description={outcome?.message ?? SIGN_UP_LINK_TEXT.alreadyVerified}
              action={logIn(outcome?.email)}
            />
          )}
        </View>
      </Screen>
    );
  }

  if (link.isPending) {
    return (
      <Screen>
        {header}
        <Skeleton className="h-48 w-full rounded-card" />
      </Screen>
    );
  }

  const { username, sameDevice } = link.data;
  if (sameDevice) {
    return (
      <Screen>
        {header}
        <View className="flex-1 justify-center gap-4">
          {error && <InlineAlert tone="danger">{error}</InlineAlert>}
          <EmptyState
            icon={MailCheck}
            title={SIGN_UP_LINK_TEXT.heading}
            description={SIGN_UP_LINK_TEXT.sameDeviceDescription(username)}
            action={
              <Button size="lg" loading={!!pending} disabled={!!pending} onPress={() => void continueHere()}>
                {SIGN_UP_LINK_TEXT.sameDeviceAction}
              </Button>
            }
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <AuthHeader title={SIGN_UP_LINK_TEXT.heading} description={SIGN_UP_LINK_TEXT.description(username)} />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="gap-4">
        <Field label={SIGN_UP_LINK_TEXT.password} nativeID="password-label">
          <PasswordInput
            accessibilityLabelledBy="password-label"
            accessibilityLabel={SIGN_UP_LINK_TEXT.password}
            value={password}
            onChangeText={setPassword}
            autoComplete="current-password"
            textContentType="password"
            maxLength={AUTH_LIMITS.passwordMax}
            returnKeyType="go"
            onSubmitEditing={() => void verifyWithPassword()}
            editable={!pending}
          />
        </Field>
        <Link href="/forgot-password" asChild>
          <Text variant="link" accessibilityRole="link" className="self-end">
            {SIGN_UP_LINK_TEXT.forgot}
          </Text>
        </Link>
        <View className="gap-2">
          <Button block size="lg" loading={pending === "verify"} disabled={!password || !!pending} onPress={() => void verifyWithPassword()}>
            {SIGN_UP_LINK_TEXT.action}
          </Button>
          <Button block variant="ghost" loading={pending === "refuse"} disabled={!!pending} onPress={() => void refuse()}>
            {SIGN_UP_LINK_TEXT.refuse}
          </Button>
        </View>
      </View>
    </Screen>
  );
}
