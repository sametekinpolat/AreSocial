import { Redirect } from "expo-router";
import { useSession } from "@/providers/session";

/**
 * Sends the account to the step it still needs, in the web's order. The
 * email-and-username step for OAuth sign-ups is gone (#274): accounts are
 * only created by email sign-up now.
 */
export default function OnboardingStart() {
  const { onboarding } = useSession();
  if (onboarding?.mustSetPassword) return <Redirect href="/set-password" />;
  return <Redirect href="/choose-username" />;
}
