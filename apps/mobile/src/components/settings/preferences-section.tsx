import { Languages, Monitor, Moon, Palette, Sun } from "lucide-react-native";
import { Chip, SectionCard, SegmentedControl, useToast } from "@/components/ui";
import { useSetTheme } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { PushCard } from "./push-card";
import { useThemePreference, type ThemePreference } from "@/theme/theme-provider";

const THEMES = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;

/** Settings → Preferences (#269): the theme applies at once and is saved to the account, like the web. Push notifications are per phone (#273). */
export function PreferencesSection() {
  const { preference } = useThemePreference();
  const setTheme = useSetTheme();
  const toast = useToast();
  return (
    <>
      <SectionCard
        icon={Palette}
        title="Appearance"
        description="Saved to your account, so it follows you to other devices. Auto matches your system."
      >
        <SegmentedControl<ThemePreference>
          label="Theme"
          options={THEMES}
          value={preference}
          onChange={(theme) => {
            if (theme === preference) return;
            setTheme.mutate(theme, { onError: (e) => toast(errorMessage(e), "danger") });
          }}
        />
      </SectionCard>
      <PushCard />
      <SectionCard
        icon={Languages}
        title="Language & translation"
        description="AreSocial is English-only for now. Interface languages and translation settings are on the way."
        action={<Chip label="Coming soon" />}
      />
    </>
  );
}
