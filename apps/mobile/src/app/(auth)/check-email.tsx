import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { MailCheck, MailWarning, RefreshCw } from "lucide-react-native";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, InlineAlert, Screen, SectionCard, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { useVerifiedEmail } from "@/hooks/use-verification-status";
import { errorMessage } from "@/lib/errors";
import { signupProofStore } from "@/lib/signup-proof";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";

/**
 * "Check your email" after registering or onboarding, or when logging in
 * before verifying. When this device registered (it holds the sign-up
 * proof), the screen notices the email being verified anywhere (#306) and
 * hands over to the login screen with the email filled in. A link opened in
 * this app signs in by itself instead (see verify.tsx).
 */
export default function CheckEmail() {
  const { email = "", sent, unverified } = useLocalSearchParams<{ email?: string; sent?: string; unverified?: string }>();
  const failed = sent === "0";
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [wait, setWait] = useState(0);
  const [pending, setPending] = useState(false);
  const [proof, setProof] = useState<string | null>(null);
  const verifiedEmail = useVerifiedEmail(proof);

  useEffect(() => {
    if (email && !unverified) void signupProofStore.forEmail(email).then(setProof);
  }, [email, unverified]);

  // Replaced, not pushed over, so it isn't left in the back stack. Only
  // while it's the screen on top: a link opened in the app takes over.
  useFocusEffect(
    useCallback(() => {
      if (!verifiedEmail) return;
      void signupProofStore.clear();
      router.replace({ pathname: "/login", params: { email: verifiedEmail, verified: "1" } });
    }, [verifiedEmail])
  );

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function resend() {
    if (!email || wait > 0) return;
    setPending(true);
    setMessage(null);
    try {
      const result = await api.auth.resendVerification(email);
      setMessage({ tone: "success", text: result.message });
      setWait(AUTH_LIMITS.resendWaitSeconds);
    } catch (e) {
      setMessage({ tone: "danger", text: errorMessage(e) });
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader
        title={failed ? "Your account is ready" : unverified ? "Confirm your email first" : "Check your email"}
        description={
          failed
            ? `We couldn't send the confirmation link to ${email}. Resend it below.`
            : proof
              ? `We sent a confirmation link to ${email}. Open it on this phone and you're in.`
              : `We sent a confirmation link to ${email}. Open it, then come back and log in.`
        }
      />
      {message && <InlineAlert tone={message.tone} announce>{message.text}</InlineAlert>}
      <SectionCard
        icon={failed ? MailWarning : MailCheck}
        title={failed ? "Send it again" : "Didn't get it?"}
        description={failed ? undefined : "Can't find it? Check spam, or resend after a minute."}
      >
        <Button block variant="soft" icon={RefreshCw} loading={pending} disabled={!email || wait > 0} onPress={resend}>
          {wait > 0 ? `Resend in ${wait}s` : "Resend email"}
        </Button>
      </SectionCard>
      <Button block size="lg" onPress={() => router.replace(email ? { pathname: "/login", params: { email } } : "/login")}>
        {"I've confirmed it, log in"}
      </Button>
      <Text variant="small" className="text-center">
        The link opens the AreSocial website.
      </Text>
    </Screen>
  );
}
