"use client";

import { RulesEditor, type EditableRule } from "@/components/communities/rules-editor";
import { NoPermission } from "./mod-ui";

type SettingsTabProps = {
  community: { id: string; name: string };
  rules: EditableRule[];
  canManageSettings: boolean;
};

export function SettingsTab({ community, rules, canManageSettings }: SettingsTabProps) {
  if (!canManageSettings) return <NoPermission what="settings" />;
  return <RulesEditor community={community} rules={rules} />;
}
