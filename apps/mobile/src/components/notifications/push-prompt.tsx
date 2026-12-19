import { View } from "react-native";
import { BellRing } from "lucide-react-native";
import { Button, SectionCard, useToast } from "@/components/ui";
import { usePushPrompt, useTurnOnPush } from "@/hooks/use-push";
import { errorMessage } from "@/lib/errors";

/**
 * Top of the Alerts tab (#273): offers pushes once, when the user is
 * already looking at notifications, instead of asking on first launch.
 * Hidden after it's answered or dismissed; Settings can still turn pushes on.
 */
export function PushPrompt() {
  const prompt = usePushPrompt();
  const turnOn = useTurnOnPush();
  const toast = useToast();
  if (!prompt.show) return null;
  return (
    <SectionCard
      icon={BellRing}
      title="Get notified on this phone"
      description="Replies, invites and events reach you even when AreSocial is closed."
      className="mx-4 mt-3"
    >
      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          loading={turnOn.isPending}
          onPress={() =>
            turnOn.mutate(undefined, {
              onSettled: () => void prompt.dismiss(),
              onError: (e) => toast(errorMessage(e), "danger"),
            })
          }
        >
          Turn on
        </Button>
        <Button className="flex-1" variant="ghost" onPress={() => void prompt.dismiss()}>
          Not now
        </Button>
      </View>
    </SectionCard>
  );
}
