"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommunityTheme } from "@/components/community/community-theme";
import { PageHeader } from "@/components/ui/page-header";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { RulesEditor, type EditableRule } from "@/components/communities/rules-editor";
import { FlairsEditor } from "@/components/communities/flairs-editor";
import type { ManagedFlair } from "@aresocial/shared/validations/flair";

type RulesSettingsClientProps = {
  community: { id: string; name: string };
  rules: EditableRule[];
  /** Post flairs (#320); null where a community can't have them (profiles). */
  flairs: { flairs: ManagedFlair[]; required: boolean } | null;
};

export function RulesSettingsClient({ community, rules, flairs }: RulesSettingsClientProps) {
  return (
    // TODO: pass the moderator-chosen colour once Community has a colour field.
    <CommunityTheme name={community.name} color={null} className="mx-auto w-full max-w-2xl px-4 py-5 sm:py-8">
      <PageHeader
        back={{ href: `/communities/${community.name}`, label: `Back to c/${community.name}` }}
        leading={<CommunityAvatar name={community.name} size="lg" />}
        eyebrow={`c/${community.name}`}
        title={flairs ? "Rules and flairs" : "Community rules"}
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
      {flairs && (
        <div className="mt-8">
          <FlairsEditor communityId={community.id} flairs={flairs.flairs} required={flairs.required} />
        </div>
      )}
    </CommunityTheme>
  );
}
