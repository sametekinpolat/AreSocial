import { Languages, Palette } from "lucide-react-native";
import { Chip, SectionCard } from "@/components/ui";
import { PushCard } from "./push-card";
import { ThemeSwitch } from "./theme-switch";

/** Settings → Preferences (#269): the theme applies at once and is saved to the account, like the web. Push notifications are per phone (#273). */
export function PreferencesSection() {
  return (
    <>
      <SectionCard
        icon={Palette}
        title="Appearance"
        description="Saved to your account, so it follows you to other devices. Auto matches your system."
      >
        <ThemeSwitch />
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
