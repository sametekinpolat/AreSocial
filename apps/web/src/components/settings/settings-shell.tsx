"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Palette, Settings, ShieldCheck, UserRound, UserX } from "lucide-react";
import { IconBadge } from "@/components/ui/icon-badge";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedLinks } from "@/components/ui/segmented-control";

export const SETTINGS_SECTIONS = [
  { value: "profile", label: "Profile", icon: UserRound },
  { value: "preferences", label: "Preferences", icon: Palette },
  { value: "account", label: "Account", icon: ShieldCheck },
  { value: "privacy", label: "Privacy", icon: UserX },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["value"];

/** Page frame for settings: title + links to the sections, with the section's cards below. */
export function SettingsShell({
  section,
  onSectionChange,
  footer,
  children,
}: {
  section: SettingsSection;
  /** Styleguide only: shows a section in place instead of following its link. */
  onSectionChange?: (section: SettingsSection) => void;
  /** Small print under the cards, e.g. which build is running. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeader
        leading={
          <IconBadge size="lg">
            <Settings />
          </IconBadge>
        }
        title="Settings"
        description="Your profile, how AreSocial looks, and how you sign in."
      />
      <div className="sticky top-below-topbar z-20 -mx-4 mb-5 bg-canvas/90 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
        <SegmentedLinks
          aria-label="Settings sections"
          tone="tint"
          options={SETTINGS_SECTIONS.map((s) => ({ ...s, href: `/settings/${s.value}` }))}
          value={section}
          onNavigate={(next, event) => {
            if (!onSectionChange) return;
            event.preventDefault();
            onSectionChange(next);
          }}
        />
      </div>
      <div className="space-y-4">{children}</div>
      {footer && <p className="mt-8 text-center text-xs text-fg-subtle">{footer}</p>}
    </div>
  );
}

/** SettingsShell driven by the URL: each section is its own route. */
export function RoutedSettingsShell({ footer, children }: { footer?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const current = SETTINGS_SECTIONS.find((s) => pathname.startsWith(`/settings/${s.value}`))?.value ?? "profile";

  return (
    <SettingsShell section={current} footer={footer}>
      {children}
    </SettingsShell>
  );
}
