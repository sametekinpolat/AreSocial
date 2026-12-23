import { Alert, View } from "react-native";
import { Monitor, Smartphone } from "lucide-react-native";
import type { TrustedDeviceItem } from "@aresocial/shared/api";
import { formatRelativeDate } from "@aresocial/shared/format";
import { Button, Chip, Text, useToast } from "@/components/ui";
import { useForgetTrustedDevices, useTrustedDevices } from "@/hooks/use-two-factor";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/theme-provider";

/** Remembered devices (#350), in the Devices card under the sessions. Nothing when there are none. */
export function TrustedDevices() {
  const { colors } = useTheme();
  const toast = useToast();
  const { one, all } = useForgetTrustedDevices();
  const devices = useTrustedDevices().data?.items ?? [];
  const busy = one.isPending || all.isPending;
  if (devices.length === 0) return null;

  const ask = (title: string, action: string, run: () => void) =>
    Alert.alert(title, "The next sign-in there will need a two-factor code.", [
      { text: "Cancel", style: "cancel" },
      { text: action, style: "destructive", onPress: run },
    ]);
  const onError = (e: unknown) => toast(errorMessage(e), "danger");
  const forget = (device: TrustedDeviceItem) =>
    ask(`Forget ${device.label}?`, "Forget", () => one.mutate(device, { onSuccess: () => toast("Device forgotten.", "success"), onError }));
  const forgetAll = () =>
    ask("Forget all remembered devices?", "Forget all", () => all.mutate(undefined, { onSuccess: (r) => toast(r.message, "success"), onError }));

  return (
    <View className="gap-3 border-t border-line pt-4">
      <View className="flex-row items-start gap-3">
        <View className="flex-1 gap-0.5">
          <Text variant="label" accessibilityRole="header">
            Remembered devices
          </Text>
          <Text variant="small">They sign in with the password alone, without a two-factor code.</Text>
        </View>
        {devices.length > 1 && (
          <Button size="sm" variant="ghost" disabled={busy} onPress={forgetAll}>
            Forget all
          </Button>
        )}
      </View>
      {devices.map((device) => {
        const Icon = device.kind === "web" ? Monitor : Smartphone;
        return (
          <View key={device.id} className="flex-row items-center gap-3">
            <View className="size-9 items-center justify-center rounded-control bg-surface-2">
              <Icon size={16} color={colors["fg-muted"]} />
            </View>
            <View className="min-w-0 flex-1">
              <View className="flex-row items-center gap-2">
                <Text variant="label" numberOfLines={1} className="shrink">
                  {device.label}
                </Text>
                {device.current && <Chip label="This device" />}
              </View>
              <Text variant="small" numberOfLines={1}>
                {`remembered ${formatRelativeDate(device.createdAt)} · last used ${formatRelativeDate(device.lastUsedAt)}`}
              </Text>
            </View>
            <Button size="sm" variant="ghost" disabled={busy} onPress={() => forget(device)} accessibilityLabel={`Forget ${device.label}`}>
              Forget
            </Button>
          </View>
        );
      })}
    </View>
  );
}
