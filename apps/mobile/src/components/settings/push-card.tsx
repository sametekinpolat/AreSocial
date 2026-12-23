import { Linking, Switch, View } from "react-native";
import { BellRing } from "lucide-react-native";
import { PUSH_NOTIFICATION_TYPES, type PushNotificationType } from "@aresocial/shared/validations/settings";
import { Button, InlineAlert, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { usePushPermission, usePushSettings, useSetMutedTypes, useTurnOffPush, useTurnOnPush } from "@/hooks/use-push";
import { errorMessage } from "@/lib/errors";
import { pushAvailable } from "@/lib/push";
import { useTheme } from "@/theme/theme-provider";

/** What each type is called in Settings; reports go to moderators only. */
export const PUSH_TYPE_LABELS: Record<PushNotificationType, { label: string; hint: string }> = {
  REPLY: { label: "Replies", hint: "Replies to your posts and comments" },
  DIRECT_MESSAGE: { label: "Messages", hint: "New direct messages. Never shows what they say" },
  COMMUNITY_INVITE: { label: "Community invites", hint: "When someone invites you to a community" },
  COMMUNITY_EVENT: { label: "Community events", hint: "New events in your communities" },
  REPORTS: { label: "Reports to review", hint: "For moderators: reports waiting in your queue" },
  URGENT_REPORT: { label: "Urgent reports", hint: "For moderators: threats, self-harm and similar" },
  BADGE_REVOKED: { label: "Badges", hint: "When a moderator removes one of your badges" },
  MALWARE_BLOCKED: { label: "Antivirus alerts", hint: "For global moderators: an upload was blocked as malware" },
  COMMUNITY_DELETED: { label: "Deleted communities", hint: "For moderators: the owner deleted a community you moderate" },
  COMMUNITY_ROLE: { label: "Community roles", hint: "When you become a moderator or an owner, or stop being a moderator" },
};

/**
 * Settings → Preferences → Push notifications (#273): on or off for this
 * phone, and which kinds it gets. Saved per phone, since each phone has
 * its own token.
 */
export function PushCard() {
  const { colors } = useTheme();
  const toast = useToast();
  const permission = usePushPermission();
  const settings = usePushSettings();
  const turnOn = useTurnOnPush();
  const turnOff = useTurnOffPush();
  const setMuted = useSetMutedTypes();
  const description = "Get a push on this phone when something happens. Pushes say only what kind of thing happened, never names or text.";

  if (!pushAvailable) {
    return <SectionCard icon={BellRing} title="Push notifications" description="Push notifications aren't available in this build of the app." />;
  }
  if (permission.isPending || settings.isPending) {
    return (
      <SectionCard icon={BellRing} title="Push notifications" description={description}>
        <Skeleton className="h-10 w-full rounded-control" />
      </SectionCard>
    );
  }

  const enabled = permission.data === "granted" && !!settings.data?.registered;
  const muted = settings.data?.mutedTypes ?? [];
  const busy = turnOn.isPending || turnOff.isPending;

  return (
    <SectionCard
      icon={BellRing}
      title="Push notifications"
      description={description}
      action={
        permission.data !== "denied" && (
          <Switch
            accessibilityLabel="Push notifications on this phone"
            value={enabled}
            disabled={busy}
            trackColor={{ true: colors.tint, false: colors["line-strong"] }}
            onValueChange={(on) => {
              const mutation = on ? turnOn : turnOff;
              mutation.mutate(undefined, {
                onSuccess: (result) => {
                  if (on && !result) toast("Notifications are off for AreSocial in your phone's settings.", "danger");
                },
                onError: (e) => toast(errorMessage(e), "danger"),
              });
            }}
          />
        )
      }
    >
      {permission.data === "denied" ? (
        <View className="gap-3">
          <InlineAlert tone="warning">{"Notifications are turned off for AreSocial in your phone's settings."}</InlineAlert>
          <Button variant="outline" onPress={() => void Linking.openSettings()}>
            Open phone settings
          </Button>
        </View>
      ) : (
        enabled && (
          <View className="gap-1">
            {PUSH_NOTIFICATION_TYPES.map((type) => (
              <View key={type} className="flex-row items-center gap-3 py-1">
                <View className="flex-1">
                  <Text className="font-body-semibold text-sm text-fg">{PUSH_TYPE_LABELS[type].label}</Text>
                  <Text className="font-body text-xs text-fg-subtle">{PUSH_TYPE_LABELS[type].hint}</Text>
                </View>
                <Switch
                  accessibilityLabel={`Push ${PUSH_TYPE_LABELS[type].label.toLowerCase()}`}
                  value={!muted.includes(type)}
                  disabled={setMuted.isPending}
                  trackColor={{ true: colors.tint, false: colors["line-strong"] }}
                  onValueChange={(on) =>
                    setMuted.mutate(on ? muted.filter((t) => t !== type) : [...muted, type], {
                      onError: (e) => toast(errorMessage(e), "danger"),
                    })
                  }
                />
              </View>
            ))}
          </View>
        )
      )}
    </SectionCard>
  );
}
