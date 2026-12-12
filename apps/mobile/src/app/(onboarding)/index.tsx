import { Redirect } from "expo-router";
import { useSession } from "@/providers/session";

/** Sends the account to the step it still needs, in the web's order. */
export default function OnboardingStart() {
  const { onboarding } = useSession();
  if (onboarding?.mustSetPassword) return <Redirect href="/set-password" />;
  if (onboarding?.mustChooseUsername) return <Redirect href="/choose-username" />;
  return <Redirect href="/details" />;
}
