import { Languages, Palette } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { SectionCard } from "@/components/ui/section-card";
import { ThemeSwitch } from "@/components/ui/mode-toggle";

/**
 * Theme changes apply instantly through next-themes; ThemePreferenceSync
 * (in the main layout) saves them to the account.
 */
export function PreferencesSettings() {
  return (
    <>
      <SectionCard
        icon={<Palette />}
        title="Appearance"
        description="Saved to your account, so it follows you to other devices. Auto matches your system."
      >
        <ThemeSwitch />
      </SectionCard>
      <SectionCard
        icon={<Languages />}
        iconTone="neutral"
        title="Language & translation"
        description="AreSocial is English-only for now. Interface languages and translation settings are on the way."
        action={<Chip tone="neutral">Coming soon</Chip>}
      />
    </>
  );
}
