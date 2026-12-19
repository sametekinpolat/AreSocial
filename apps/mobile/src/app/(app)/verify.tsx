import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { EmailLinkScreen } from "@/components/email-links/email-link-screen";
import { api } from "@/lib/api";
import { signupProofStore, type SignupProof } from "@/lib/signup-proof";
import { useSession } from "@/providers/session";

/**
 * The sign-up verification link (`/verify?token=`), opened in the app (#272).
 * On the phone that registered, the link and the stored sign-up proof
 * together sign in at once (#306), like the web's same browser (#155); the
 * server checks they belong to the same sign-up. Anywhere else it only
 * verifies, and "Log in" has the email filled in.
 */
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const session = useSession();
  const [saved, setSaved] = useState<SignupProof | null>(null);

  useEffect(() => {
    void signupProofStore.get().then(setSaved);
  }, []);

  async function run(t: string) {
    const stored = await signupProofStore.get();
    const result = await api.auth.emailLinks.verifyEmail(t, stored ? { proof: stored.proof, ...session.device() } : undefined);
    if (result.status === "signed_in") {
      await session.adoptSignIn(result);
      // Onboarding, when unfinished, replaces every screen by itself.
      if (result.onboarding.complete) router.replace("/");
    }
    return result.message;
  }

  return (
    <EmailLinkScreen
      token={token}
      title="Verify your email"
      icon={MailCheck}
      description="Confirm this is your email address to finish creating your account."
      action="Verify my email"
      run={run}
      loginParams={saved ? { email: saved.email, verified: "1" } : undefined}
    />
  );
}
