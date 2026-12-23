import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { UsernameField } from "@/components/auth/username-field";
import { AuthHeader } from "@/components/layout/auth-header";
import { OnboardingFooter } from "@/components/layout/onboarding-footer";
import { Button, InlineAlert, Screen } from "@/components/ui";
import { usernameBlocked, useUsernameAvailability } from "@/hooks/use-username-availability";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

/** For accounts whose username broke the rules added in #140 (`mustChooseUsername`). */
export default function ChooseUsername() {
  const { user, updateAccount, reload } = useSession();
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const availability = useUsernameAvailability(username);
  const canSubmit = username.trim().length > 0 && !usernameBlocked(availability) && !pending;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setPending(true);
    try {
      const { onboarding, username: saved } = await api.me.chooseUsername(username.trim());
      updateAccount({ user: { username: saved }, onboarding });
      void reload();
      if (!onboarding.complete) router.replace("/onboarding");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <AuthHeader
        title="Choose a new username"
        description={`Usernames now use only lowercase letters, numbers and underscores, so "${user?.username ?? ""}" has to change. Pick a new one to continue.`}
      />
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="gap-4">
        <UsernameField value={username} onChange={setUsername} status={availability} disabled={pending} />
        <Button block size="lg" loading={pending} disabled={!canSubmit} onPress={submit}>
          Save username
        </Button>
      </View>
      <OnboardingFooter />
    </Screen>
  );
}
