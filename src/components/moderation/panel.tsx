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
import { ReportsTab } from "./reports-tab";
import type { ReportCategoryKey } from "@/lib/reports/categories";
import { PostsTab } from "./posts-tab";
import { CommentsTab } from "./comments-tab";
import { RestrictionsTab } from "./restrictions-tab";
import { ModLogTab } from "./mod-log-tab";
import { SettingsTab } from "./settings-tab";
import { GovernanceTab } from "./governance-tab";
import type { ModerationContext } from "@/lib/moderation/permissions";

// ─── Types mirrored from server page queries ──────────────────────────────────

type Report = {
  id: string;
  status: string;
  category: ReportCategoryKey | null;
  categoryDetail: string | null;
  platformStatus: string | null;
  customReason: string | null;
  createdAt: Date;
  reporter: { username: string | null; email: string | null };
  reportedUser: { username: string | null; email: string | null } | null;
  post: { title: string; id: string } | null;
  comment: { body: string; id: string; post: { id: string; title: string } } | null;
  rule: { title: string } | null;
};

type Post = {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: Date;
  user: { username: string | null; email: string | null };
  mediaCount: number;
};

type Comment = {
  id: string;
  body: string;
  isDeleted: boolean;
  createdAt: Date;
  user: { username: string | null; email: string | null };
  post: { title: string; id: string };
};

type Restriction = {
  id: string;
  type: string;
  reason: string | null;
  expiresAt: Date | null;
  createdAt: Date;
  user: { id: string; username: string | null; email: string | null };
  moderator: { username: string | null; email: string | null };
};

type ModLogEntry = {
  id: string;
  action: string;
  details: unknown;
  createdAt: Date;
  moderator: { username: string | null; email: string | null };
  targetUser: { username: string | null; email: string | null } | null;
  targetPost: { title: string } | null;
  targetComment: { body: string } | null;
};

type Rule = {
  id: string;
  title: string;
  description: string | null;
  displayOrder: number;
};

type Moderator = {
  userId: string;
  canManageSettings: boolean;
  canManagePosts: boolean;
  canRestrictUsers: boolean;
  user: { username: string | null; email: string | null };
};

type PanelProps = {
  community: { id: string; name: string; status: string; ownerId: string };
  ctx: ModerationContext;
  reports: Report[];
  posts: Post[];
  comments: Comment[];
  restrictions: Restriction[];
  modLogs: ModLogEntry[];
  rules: Rule[];
  moderators: Moderator[];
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
}: PanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>("reports");

  const pendingReports = reports.filter((r) => r.status === "PENDING").length;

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
        back={{ href: `/communities/${community.name}`, label: `Back to c/${community.name}` }}
        leading={<CommunityAvatar name={community.name} size="lg" />}
        eyebrow={`c/${community.name}`}
        title="Mod tools"
        badges={
          <>
            {community.status === "CLOSED" && <Chip tone="danger">Closed</Chip>}
            {ctx.isGlobalModerator && <Chip tone="solid">Platform mod</Chip>}
            {ctx.isCommunityOwner && <Chip tone="warning">Owner</Chip>}
            {ctx.isCommunityModerator && !ctx.isCommunityOwner && <Chip tone="tint">Moderator</Chip>}
          </>
        }
      />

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
        {activeTab === "reports" && <ReportsTab communityId={community.id} communityName={community.name} reports={reports} />}
        {activeTab === "posts" && (
          <PostsTab communityId={community.id} communityName={community.name} posts={posts} canManagePosts={ctx.canManagePosts} />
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
