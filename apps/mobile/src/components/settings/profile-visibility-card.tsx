import { Switch, View } from "react-native";
import { EyeOff } from "lucide-react-native";
import { PROFILE_PRIVACY_KEYS, PROFILE_PRIVACY_LABELS } from "@aresocial/shared/validations/profile-privacy";
import { Button, InlineAlert, SectionCard, Skeleton, Text, useToast } from "@/components/ui";
import { useProfilePrivacy, useSetProfilePrivacy } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

/**
 * Settings → Privacy → Profile visibility (#317), like the web's. Each switch
 * saves on its own. Hidden lists still show to you and to global moderators.
 */
export function ProfileVisibilityCard() {
  const settings = useProfilePrivacy();
  const save = useSetProfilePrivacy();
  const toast = useToast();
  const { colors } = useTheme();
  const value = settings.data;

  return (
    <SectionCard
      icon={EyeOff}
      title="Profile visibility"
      description="Choose what others see on your profile. You and global moderators can still see everything."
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
        <View className="gap-1">
          {PROFILE_PRIVACY_KEYS.map((key) => {
            const { label, hint } = PROFILE_PRIVACY_LABELS[key];
            return (
              <View key={key} className="flex-row items-center gap-3 py-1">
                <View className="flex-1">
                  <Text className="font-body-semibold text-sm text-fg">{label}</Text>
                  <Text className="font-body text-xs text-fg-subtle">{hint}</Text>
                </View>
                <Switch
                  accessibilityLabel={label}
                  value={value[key]}
                  disabled={save.isPending}
                  trackColor={{ true: colors.tint, false: colors["line-strong"] }}
                  onValueChange={(on) =>
                    save.mutate(
                      { [key]: on },
                      { onSuccess: () => toast("Saved", "success"), onError: (e) => toast(errorMessage(e), "danger") }
                    )
                  }
                />
              </View>
            );
          })}
        </View>
      )}
    </SectionCard>
  );
}
