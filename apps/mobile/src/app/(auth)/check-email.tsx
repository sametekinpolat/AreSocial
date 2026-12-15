import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { MailCheck, RefreshCw } from "lucide-react-native";
import { AuthHeader } from "@/components/layout/auth-header";
import { Button, InlineAlert, Screen, SectionCard, Text } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

const COOLDOWN = 60;

/**
 * "Check your email" after registering or onboarding, or when logging in
 * before verifying. The link opens the website for now; then log in here.
 */
export default function CheckEmail() {
  const { email = "", sent, unverified } = useLocalSearchParams<{ email?: string; sent?: string; unverified?: string }>();
  const failed = sent === "0";
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [wait, setWait] = useState(0);
  const [pending, setPending] = useState(false);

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
      setWait(COOLDOWN);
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
            : `We sent a confirmation link to ${email}. Open it, then come back and log in.`
        }
      />
      {message && <InlineAlert tone={message.tone}>{message.text}</InlineAlert>}
      <SectionCard icon={MailCheck} title="Didn't get it?" description="Can't find it? Check spam, or resend after a minute.">
        <Button block variant="soft" icon={RefreshCw} loading={pending} disabled={!email || wait > 0} onPress={resend}>
          {wait > 0 ? `Resend in ${wait}s` : "Resend email"}
        </Button>
      </SectionCard>
      <Button block size="lg" onPress={() => router.replace("/login")}>
        {"I've confirmed it, log in"}
      </Button>
      <Text variant="small" className="text-center">
        The link opens the AreSocial website.
      </Text>
    </Screen>
  );
}
