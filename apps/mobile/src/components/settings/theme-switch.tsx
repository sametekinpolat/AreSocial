import { Monitor, Moon, Sun } from "lucide-react-native";
import { SegmentedControl, useToast } from "@/components/ui";
import { useSetTheme } from "@/hooks/use-settings";
import { errorMessage } from "@/lib/errors";
import { useThemePreference, type ThemePreference } from "@/theme/theme-provider";

const THEMES = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
] as const;

/** Auto / Light / Dark (#269): applies at once and saves to the account. In Settings and the account drawer (#305). */
export function ThemeSwitch() {
  const { preference } = useThemePreference();
  const setTheme = useSetTheme();
  const toast = useToast();
  return (
    <SegmentedControl<ThemePreference>
      label="Theme"
      options={THEMES}
      value={preference}
      onChange={(theme) => {
        if (theme === preference) return;
        setTheme.mutate(theme, { onError: (e) => toast(errorMessage(e), "danger") });
      }}
    />
  );
}
