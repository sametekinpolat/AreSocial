import { View } from "react-native";
import { router } from "expo-router";
import { ShieldCheck } from "lucide-react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, SectionCard } from "@/components/ui";
import { useTwoFactorStatus } from "@/hooks/use-two-factor";
import { protectAccountSnooze } from "@/lib/protect-account-snooze";
import { useSession } from "@/providers/session";

const setUp = () => router.push({ pathname: "/settings", params: { section: "account" } });

/** In a community's mod tools, for a global moderator without an authenticator app (#350). */
export function TwoFactorRequired() {
  return (
    <EmptyState
      icon={ShieldCheck}
      title="Set up two-factor authentication"
      description="Global moderators need an authenticator app before they can use the moderation tools. It takes about a minute."
      action={<Button onPress={setUp}>Set it up</Button>}
    />
  );
}

/**
 * On the home screen (#350): the set-up prompt for global moderators, who
 * must have an authenticator app, and "Protect your account" for community
 * moderators and verified staff, who can put it off.
 */
export function TwoFactorHomePrompt() {
  const { user } = useSession();
  const { data: status } = useTwoFactorStatus();
  if (!user || !status) return null;
  if (status.required) {
    return (
      <SectionCard
        icon={ShieldCheck}
        title="Set up two-factor authentication"
        description="You need an authenticator app before you can use the moderation tools."
      >
        <View className="flex-row justify-end">
          <Button size="sm" onPress={setUp}>
            Set it up
          </Button>
        </View>
      </SectionCard>
    );
  }
  return status.suggested ? <ProtectAccount userId={user.id} /> : null;
}

function ProtectAccount({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const key = ["protect-account-snooze", userId];
  // Shown only once the phone has answered, so a put-off prompt never flashes.
  const { data: snoozed } = useQuery({ queryKey: key, queryFn: () => protectAccountSnooze.active(userId), staleTime: Infinity });
  if (snoozed !== false) return null;

  function notNow() {
    queryClient.setQueryData(key, true);
    void protectAccountSnooze.start(userId);
  }

  return (
    <SectionCard
      icon={ShieldCheck}
      title="Protect your account"
      description="Your role gives you more access than most, so your account is worth more to someone who steals your password. Turn on two-factor authentication to ask for a code too."
    >
      <View className="flex-row justify-end gap-2">
        <Button size="sm" variant="ghost" onPress={notNow}>
          Not now
        </Button>
        <Button size="sm" onPress={setUp}>
          Set it up
        </Button>
      </View>
    </SectionCard>
  );
}
