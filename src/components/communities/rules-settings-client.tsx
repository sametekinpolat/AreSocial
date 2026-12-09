"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommunityTheme } from "@/components/community/community-theme";
import { PageHeader } from "@/components/ui/page-header";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { RulesEditor, type EditableRule } from "@/components/communities/rules-editor";

type RulesSettingsClientProps = {
  community: { id: string; name: string };
  rules: EditableRule[];
};

export function RulesSettingsClient({ community, rules }: RulesSettingsClientProps) {
  return (
    // TODO: pass the moderator-chosen colour once Community has a colour field.
    <CommunityTheme name={community.name} color={null} className="mx-auto w-full max-w-2xl px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: `/communities/${community.name}`, label: `Back to c/${community.name}` }}
        leading={<CommunityAvatar name={community.name} size="lg" />}
        eyebrow={`c/${community.name}`}
        title="Community rules"
        actions={
          <Button asChild variant="outline" size="sm" className="max-sm:hidden">
            <Link href={`/communities/${community.name}/moderation`}>
              <Shield />
              Mod tools
            </Link>
          </Button>
        }
      />
      <RulesEditor community={community} rules={rules} />
    </CommunityTheme>
  );
}
