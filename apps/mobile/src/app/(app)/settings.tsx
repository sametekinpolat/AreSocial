import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SignInRequired } from "@/components/auth/sign-in-required";
import { CloudOff, Palette, ShieldCheck, UserRound, UserX } from "lucide-react-native";
import { Button, EmptyState, Screen, SegmentedControl, Skeleton } from "@/components/ui";
import { AccountSection } from "@/components/settings/account-section";
import { PreferencesSection } from "@/components/settings/preferences-section";
import { PrivacySection } from "@/components/settings/privacy-section";
import { ProfileSection } from "@/components/settings/profile-section";
import { useMySettings } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";

const SECTIONS = [
  { value: "profile", label: "Profile", icon: UserRound },
  { value: "preferences", label: "Look", icon: Palette },
  { value: "account", label: "Account", icon: ShieldCheck },
  { value: "privacy", label: "Privacy", icon: UserX },
] as const;

type Section = (typeof SECTIONS)[number]["value"];
const isSection = (value: unknown): value is Section => SECTIONS.some((s) => s.value === value);

/**
 * Settings (#269), the web's Settings page: Profile, Preferences, Account
 * and Privacy as tabs, each built from the same cards. `?section=` opens one.
 */
export default function SettingsScreen() {
  const { status } = useSession();
  const params = useLocalSearchParams<{ section?: string }>();
  const section: Section = isSection(params.section) ? params.section : "profile";
  const settings = useMySettings();
  if (status !== "signed-in") return <SignInRequired title="Log in to see your settings" />;

  return (
    <Screen>
      <Stack.Screen options={{ title: "Settings" }} />
      <SegmentedControl<Section> compact label="Settings sections" options={SECTIONS} value={section} onChange={(s) => router.setParams({ section: s })} />
      <View className="gap-4">
        {section === "preferences" ? (
          <PreferencesSection />
        ) : section === "privacy" ? (
          <PrivacySection />
        ) : settings.data ? (
          section === "account" ? (
            <AccountSection settings={settings.data} />
          ) : (
            <ProfileSection settings={settings.data} />
          )
        ) : settings.isPending ? (
          <View accessibilityLabel="Loading settings" className="gap-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-40 w-full rounded-card" />
            ))}
          </View>
        ) : (
          <EmptyState
            icon={CloudOff}
            tone="danger"
            title="Couldn't load your settings"
            description={errorMessage(settings.error)}
            action={<Button onPress={() => void settings.refetch()}>Try again</Button>}
          />
        )}
      </View>
    </Screen>
  );
}
