"use client";

import { useState } from "react";
import { Ban, Flag, Gavel, ListChecks, MessageSquare, ScrollText, FileText } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { StatTile } from "@/components/ui/stat-tile";
import type { Tone } from "@/components/ui/tones";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { CommunityTheme } from "@/components/community/community-theme";
import type { CommunityReport } from "@/lib/services/moderation";
import type { ReportPage } from "./report-queue";
import { ReportsTab } from "./reports-tab";
import { PostsTab } from "./posts-tab";
import { closedLabel } from "@aresocial/shared/communities";
import type { GoneBy } from "@aresocial/shared/moderation";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { CommentsTab } from "./comments-tab";
import { RestrictionsTab } from "./restrictions-tab";
import { ModLogTab } from "./mod-log-tab";
import { SettingsTab } from "./settings-tab";
import { GovernanceTab, type Moderator } from "./governance-tab";
import type { ModerationContext } from "@/lib/moderation/permissions";

// ─── Types mirrored from server page queries ──────────────────────────────────

type Post = {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  isDeleted: boolean;
  goneBy: GoneBy | null;
  createdAt: Date;
  user: { id: string; username: string | null };
  mediaCount: number;
  linkUrl: string | null;
  linkPreviewHiddenByMod: boolean;
  previewHasImage: boolean;
  flair: FlairOption | null;
};

type Comment = {
  id: string;
  body: string;
  isDeleted: boolean;
  goneBy: GoneBy | null;
  createdAt: Date;
  user: { id: string; username: string | null };
  post: { title: string; id: string };
};

type Restriction = {
  id: string;
  type: string;
  reason: string | null;
  expiresAt: Date | null;
  createdAt: Date;
  user: { id: string; username: string | null };
  moderator: { id: string; username: string | null };
};

type ModLogEntry = {
  id: string;
  action: string;
  details: unknown;
  createdAt: Date;
  moderator: { id: string; username: string | null };
  targetUser: { id: string; username: string | null } | null;
  targetPost: { title: string } | null;
  targetComment: { body: string } | null;
};

type Rule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

type PanelProps = {
  community: { id: string; name: string; status: string; ownerId: string; closedByPlatform: boolean; platformCloseReason: string | null; isDeleted: boolean };
  ctx: ModerationContext;
  /** The first page of pending reports (#410). */
  reports: ReportPage<CommunityReport>;
  posts: Post[];
  comments: Comment[];
  restrictions: Restriction[];
  modLogs: ModLogEntry[];
  rules: Rule[];
  moderators: Moderator[];
  /** Active post flairs (#320), for "Flair" on the Posts tab. */
  flairs: FlairOption[];
  /** Under the title, e.g. "Protect your account" (#349). */
  notice?: React.ReactNode;
};

type Tab =
  | "reports"
  | "posts"
  | "comments"
  | "restrictions"
  | "log"
  | "settings"
  | "governance";

export function ModerationPanel({
  community,
  ctx,
  reports,
  posts,
  comments,
  restrictions,
  modLogs,
  rules,
  moderators,
  flairs,
  notice,
}: PanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>("reports");

  const pendingReports = reports.counts.PENDING;

  const tabs = (
    [
      { value: "reports", label: "Reports", icon: Flag, show: true, count: pendingReports, alert: true },
      { value: "posts", label: "Posts", icon: FileText, show: ctx.canManagePosts },
      { value: "comments", label: "Comments", icon: MessageSquare, show: ctx.canManagePosts },
      { value: "restrictions", label: "Bans & mutes", icon: Ban, show: ctx.canRestrictUsers },
      { value: "log", label: "Mod log", icon: ScrollText, show: true },
      { value: "settings", label: "Rules", icon: ListChecks, show: ctx.canManageSettings },
      { value: "governance", label: "Team & community", icon: Gavel, show: ctx.canGovernCommunity },
    ] satisfies (SegmentedOption<Tab> & { show: boolean })[]
  ).filter((t) => t.show);

  const stats: { label: string; value: number; tab: Tab; tone: Tone; show: boolean }[] = [
    { label: "Pending reports", value: pendingReports, tab: "reports", tone: pendingReports > 0 ? "danger" : "neutral", show: true },
    { label: "Active restrictions", value: restrictions.length, tab: "restrictions", tone: "neutral", show: ctx.canRestrictUsers },
    { label: "Moderators", value: moderators.length, tab: "governance", tone: "neutral", show: ctx.canGovernCommunity },
    { label: "Rules", value: rules.length, tab: "settings", tone: "neutral", show: ctx.canManageSettings },
  ];

  return (
    // TODO: pass the moderator-chosen colour once Community has a colour field.
    <CommunityTheme name={community.name} color={null} className="mx-auto w-full max-w-4xl px-4 py-5 sm:py-8">
      <PageHeader
        back={
          // A deleted community's page is gone (#399); only global moderators get here.
          community.isDeleted
            ? { href: "/moderation", label: "Back to moderation" }
            : { href: `/communities/${community.name}`, label: `Back to c/${community.name}` }
        }
        leading={<CommunityAvatar name={community.name} size="lg" />}
        eyebrow={`c/${community.name}`}
        title="Mod tools"
        badges={
          <>
            {community.isDeleted && <Chip tone="danger">Deleted</Chip>}
            {community.status === "CLOSED" && <Chip tone="danger">{closedLabel(community)}</Chip>}
            {ctx.isGlobalModerator && <Chip tone="solid">Platform mod</Chip>}
            {ctx.isCommunityOwner && <Chip tone="warning">Owner</Chip>}
            {ctx.isCommunityModerator && !ctx.isCommunityOwner && <Chip tone="tint">Moderator</Chip>}
          </>
        }
      />

      {notice && <div className="mb-5 empty:hidden">{notice}</div>}

      {/* At-a-glance stats; tap to jump to the tab */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats
          .filter((s) => s.show)
          .map((s) => (
            <StatTile key={s.label} label={s.label} value={s.value} tone={s.tone} onClick={() => setActiveTab(s.tab)} />
          ))}
      </div>

      <nav
        aria-label="Moderation sections"
        className="sticky top-14 z-20 -mx-4 mb-5 border-b border-line bg-canvas/90 px-4 py-2 backdrop-blur-xl md:top-16"
      >
        <SegmentedControl aria-label="Moderation sections" options={tabs} value={activeTab} onChange={setActiveTab} tone="tint" variant="ghost" />
      </nav>

      <div role="tabpanel">
        {activeTab === "reports" && (
          <ReportsTab
            communityId={community.id}
            communityName={community.name}
            reports={reports}
            canManagePosts={ctx.canManagePosts}
            canRestrictUsers={ctx.canRestrictUsers}
          />
        )}
        {activeTab === "posts" && (
          <PostsTab
            communityId={community.id}
            communityName={community.name}
            posts={posts}
            flairs={flairs}
            canManagePosts={ctx.canManagePosts}
            isGlobalModerator={ctx.isGlobalModerator}
            communityDeleted={community.isDeleted}
          />
        )}
        {activeTab === "comments" && (
          <CommentsTab communityId={community.id} communityName={community.name} comments={comments} canManagePosts={ctx.canManagePosts} />
        )}
        {activeTab === "restrictions" && (
          <RestrictionsTab communityId={community.id} restrictions={restrictions} canRestrictUsers={ctx.canRestrictUsers} />
        )}
        {activeTab === "log" && <ModLogTab entries={modLogs} />}
        {activeTab === "settings" && (
          <SettingsTab community={community} rules={rules} canManageSettings={ctx.canManageSettings} />
        )}
        {activeTab === "governance" && (
          <GovernanceTab
            community={community}
            moderators={moderators}
            ctx={{
              isGlobalModerator: ctx.isGlobalModerator,
              isCommunityOwner: ctx.isCommunityOwner,
              canGovernCommunity: ctx.canGovernCommunity,
            }}
          />
        )}
      </div>
    </CommunityTheme>
  );
}
