import { Button } from "@/components/ui";
import { useSession } from "@/providers/session";

/** Lets someone leave onboarding and sign in with another account. */
export function OnboardingFooter() {
  const { signOut } = useSession();
  return (
    <Button block variant="ghost" onPress={signOut}>
      Sign out
    </Button>
  );
}
