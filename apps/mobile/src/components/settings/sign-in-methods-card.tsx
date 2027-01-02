import { View } from "react-native";
import { KeyRound, Link2, type LucideIcon } from "lucide-react-native";
import type { MySettingsResponse } from "@aresocial/shared/api";
import { Chip, SectionCard, Text } from "@/components/ui";
import { useAppConfig } from "@/hooks/use-app-config";
import { useTheme } from "@/theme/theme-provider";

/**
 * Settings → Account → Sign-in methods (#165), in the words of the web's
 * card. Only a list: connecting and disconnecting stay on the website until
 * the app can sign in with a provider itself.
 */
export function SignInMethodsCard({ settings }: { settings: MySettingsResponse }) {
  const { signInProviders = [] } = useAppConfig();
  const linked = settings.linkedProviders;
  // An older server doesn't say what is linked, so a list here could be wrong.
  if (!linked) return null;
  return (
    <SectionCard
      icon={Link2}
      title="Sign-in methods"
      description="Ways you can sign in to this account. Keep more than one, in case you lose access to one."
    >
      {settings.hasPassword && <MethodRow icon={KeyRound} label="Email & password" />}
      {linked.map((provider) => (
        <MethodRow key={provider.id} icon={Link2} label={provider.label} />
      ))}
      {(linked.length > 0 || signInProviders.length > 0) && (
        <Text variant="small">Connect or disconnect accounts on the website for now.</Text>
      )}
    </SectionCard>
  );
}

function MethodRow({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-9 items-center justify-center rounded-control bg-surface-2">
        <Icon size={16} color={colors["fg-muted"]} />
      </View>
      <Text variant="label" className="min-w-0 flex-1">
        {label}
      </Text>
      <Chip tone="success" label="Connected" className="self-center" />
    </View>
  );
}
