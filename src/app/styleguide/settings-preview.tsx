"use client";

import { useState } from "react";
import { AccountSettings } from "@/components/settings/account-settings";
import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SettingsShell, type SettingsSection } from "@/components/settings/settings-shell";
import type { AccountSettings as AccountSettingsData } from "@/lib/services/settings";

const MOCK: AccountSettingsData = {
  username: "maya_runs",
  name: "Maya Demir",
  email: "maya@example.com",
  emailVerified: new Date("2025-03-02"),
  image: null,
  bannerImageUrl: null,
  createdAt: new Date("2025-03-01"),
  postKarma: 1280,
  commentKarma: 342,
  hasPassword: true,
  theme: "system",
  linkedProviders: ["github"],
  pendingEmail: "maya.new@example.com",
};

/** Settings page with mock data (dev styleguide only; saving needs a real session). */
export function SettingsPreview() {
  const [section, setSection] = useState<SettingsSection>("profile");
  return (
    <SettingsShell section={section} onSectionChange={setSection}>
      {section === "profile" ? (
        <ProfileSettings settings={MOCK} />
      ) : section === "preferences" ? (
        <PreferencesSettings />
      ) : section === "account" ? (
        <AccountSettings settings={MOCK} />
      ) : (
        <PrivacySettings />
      )}
    </SettingsShell>
  );
}
