import { Pressable, View } from "react-native";
import { MessageCircle } from "lucide-react-native";
import { WHO_CAN_MESSAGE, WHO_CAN_MESSAGE_LABELS, type WhoCanMessage } from "@aresocial/shared/validations/messages";
import { Button, InlineAlert, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useMessagingSettings, useSetWhoCanMessage } from "@/hooks/use-messages";
import { cx } from "@/lib/cx";
import { errorMessage } from "@/lib/errors";

/**
 * Settings → Privacy → Who can message me (#341), like the web's. Saves on
 * pick. People you already talk with can always reply.
 */
export function WhoCanMessageCard() {
  const settings = useMessagingSettings();
  const save = useSetWhoCanMessage();
  const toast = useToast();
  const value = settings.data?.whoCanMessage;

  const pick = (next: WhoCanMessage) => {
    if (next === value || save.isPending) return;
    save.mutate(next, {
      onSuccess: () => toast("Saved", "success"),
      onError: (e) => toast(errorMessage(e), "danger"),
    });
  };

  return (
    <SectionCard
      icon={MessageCircle}
      title="Who can message me"
      description="Who can start a new conversation with you. People you already talk with can always reply."
    >
      {!value ? (
        settings.isError ? (
          <View className="gap-3">
            <InlineAlert tone="danger">{errorMessage(settings.error)}</InlineAlert>
            <Button size="sm" variant="soft" onPress={() => void settings.refetch()}>
              Try again
            </Button>
          </View>
        ) : (
          <Skeleton className="h-40 w-full rounded-card" />
        )
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel="Who can message me" className="gap-2">
          {WHO_CAN_MESSAGE.map((option) => {
            const checked = option === value;
            const { label, hint } = WHO_CAN_MESSAGE_LABELS[option];
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked, disabled: save.isPending }}
                accessibilityLabel={label}
                accessibilityHint={hint}
                onPress={() => pick(option)}
                className={cx("min-h-11 justify-center rounded-control border px-3 py-2.5", checked ? "border-tint bg-tint-softer" : "border-line bg-surface")}
              >
                <Text className="font-body-semibold text-sm text-fg">{label}</Text>
                <Text className="font-body text-xs text-fg-subtle">{hint}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </SectionCard>
  );
}
