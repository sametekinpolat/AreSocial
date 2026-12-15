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
  availableProviders: ["github"],
  pendingEmail: "maya.new@example.com",
  mobileDevices: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      deviceName: "Pixel 8",
      platform: "ANDROID",
      createdAt: new Date("2025-03-02"),
      lastUsedAt: new Date(Date.now() - 5 * 60_000),
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      deviceName: "Maya's iPhone",
      platform: "IOS",
      createdAt: new Date("2025-06-10"),
      lastUsedAt: new Date(Date.now() - 3 * 86_400_000),
    },
  ],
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
        <PrivacySettings
          blocked={[
            { id: "b1", username: "loud.neighbour", handle: "loud.neighbour", name: null, image: null, blockedAt: new Date(Date.UTC(2026, 11, 1)).toISOString() },
            { id: "b2", username: null, handle: "spam_bot", name: "Spam Bot", image: null, blockedAt: new Date(Date.UTC(2026, 10, 3)).toISOString() },
          ]}
          dataExport={{
            latest: {
              id: "e1",
              status: "READY",
              requestedAt: new Date(Date.UTC(2026, 11, 10, 9)),
              readyAt: new Date(Date.UTC(2026, 11, 10, 9, 4)),
              expiresAt: new Date(Date.UTC(2026, 11, 17, 9, 4)),
              sizeBytes: 48 * 1024 * 1024,
              failureReason: null,
            },
            nextRequestAt: null,
          }}
          exportSize="48 MB"
        />
      )}
    </SettingsShell>
  );
}
