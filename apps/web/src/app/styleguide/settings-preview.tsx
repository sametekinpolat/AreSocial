"use client";

import { useState } from "react";
import { AccountSettings } from "@/components/settings/account-settings";
import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SettingsShell, type SettingsSection } from "@/components/settings/settings-shell";
import type { TrustedDeviceItem, TwoFactorStatus } from "@aresocial/shared/api";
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
  universityEmail: "maya@istanbularel.edu.tr",
  universityEmailVerifiedAt: new Date("2025-03-02"),
  pendingUniversityEmail: null,
  contactIsUniversity: false,
  onlyUniversityEmail: false,
  devices: [
    {
      id: "00000000-0000-4000-8000-000000000003",
      kind: "web",
      label: "Chrome on Windows",
      platform: "Windows",
      createdAt: new Date("2025-03-02").toISOString(),
      lastUsedAt: new Date().toISOString(),
      ip: "88.230.10.4",
      city: "Istanbul",
      country: "Turkey",
      network: "Turk Telekom",
      current: true,
    },
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind: "mobile",
      label: "Pixel 8",
      platform: "Android",
      createdAt: new Date("2025-03-02").toISOString(),
      lastUsedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      ip: "176.88.1.20",
      city: "Ankara",
      country: "Turkey",
      network: "Turkcell",
      current: false,
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      kind: "mobile",
      label: "Maya's iPhone",
      platform: "iOS",
      createdAt: new Date("2025-06-10").toISOString(),
      lastUsedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      ip: null,
      city: null,
      country: null,
      network: null,
      current: false,
    },
  ],
};

const MOCK_TWO_FACTOR: TwoFactorStatus = {
  enabled: true,
  methods: [
    { method: "totp", addedAt: new Date("2025-03-02").toISOString() },
    { method: "email", addedAt: new Date("2025-06-10").toISOString() },
  ],
  recoveryCodesLeft: 8,
  required: false,
  suggested: false,
  pendingResetAt: null,
};

const MOCK_TRUSTED_DEVICES: TrustedDeviceItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    kind: "web",
    label: "Chrome on Windows",
    createdAt: new Date("2025-06-10").toISOString(),
    lastUsedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 20 * 86_400_000).toISOString(),
    current: true,
  },
];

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
        <AccountSettings
          settings={MOCK}
          universityDomains={["istanbularel.edu.tr", "arel.edu.tr"]}
          twoFactor={MOCK_TWO_FACTOR}
          trustedDevices={MOCK_TRUSTED_DEVICES}
        />
      ) : (
        <PrivacySettings
          whoCanMessage="EVERYONE"
          profilePrivacy={{ hidePosts: false, hideComments: true, hideCommunities: false }}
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
