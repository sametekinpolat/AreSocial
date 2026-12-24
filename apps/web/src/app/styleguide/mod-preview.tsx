"use client";

import { useState } from "react";
import { ModerationPanel } from "@/components/moderation/panel";
import { CreateEventForm } from "@/components/communities/create-event-form";
import { CommunityTheme } from "@/components/community/community-theme";
import { EvidencePreview } from "./evidence-preview";

const u = (username: string) => ({ id: `mock-${username}`, username });

/** Mock data for the moderation panel preview (dev styleguide only). */
export function ModPreview() {
  const [base] = useState(() => Date.now());
  const ago = (h: number) => new Date(base - h * 3_600_000);

  return (
    <div className="space-y-10">
      <ModerationPanel
        community={{ id: "c1", name: "runners", status: "ACTIVE", ownerId: "u1", isDeleted: false}}
        ctx={{
          communityName: "runners",
          isGlobalModerator: false,
          isCommunityOwner: true,
          isCommunityModerator: true,
          canManagePosts: true,
          canRestrictUsers: true,
          canManageSettings: true,
          canGovernCommunity: true,
          hasAnyAccess: true,
        }}
        reportCounts={{ PENDING: 2, RESOLVED: 1, DISMISSED: 0 }}
        reports={[
          { id: "rp1", status: "PENDING", category: null, categoryDetail: null, platformStatus: null, customReason: "Keeps posting the same shoe link in every thread.", aboutModerator: false, aboutYou: false, createdAt: ago(2), reporter: u("selin"), reportedUser: u("shoe.deals"), post: { id: "p9", title: "50% off running shoes — this week only!!!", isDeleted: true }, comment: null, rule: { title: "No spam or ads" } },
          { id: "rp2", status: "PENDING", category: "HARASSMENT", categoryDetail: "SOMEONE_ELSE", platformStatus: "PENDING", customReason: "Third time this week they've gone after slower runners.", aboutModerator: false, aboutYou: false, createdAt: ago(5), reporter: u("mert"), reportedUser: u("pace.police"), post: null, comment: { id: "cm1", body: "If you can't do sub-5 you shouldn't even call yourself a runner.", isDeleted: false, post: { id: "p2", title: "Best budget GPS watch in 2026?" } }, rule: null },
          { id: "rp3", status: "RESOLVED", category: "SPAM", categoryDetail: null, platformStatus: "RESOLVED", customReason: null, aboutModerator: false, aboutYou: false, createdAt: ago(40), reporter: u("deniz.k"), reportedUser: u("old.troll"), post: null, comment: null, rule: null },
          { id: "rp4", status: "PENDING", category: null, categoryDetail: null, platformStatus: "PENDING", aboutModerator: true, aboutYou: true, customReason: "Pinned their own event over everyone else's.", createdAt: ago(8), reporter: null, reportedUser: u("you"), post: { id: "p3", title: "Saturday long run: meet at the pier", isDeleted: false }, comment: null, rule: { title: "Be fair with pins" } },
        ]}
        posts={[
          { id: "p1", title: "Sunday long run — who's in? 18k along the coast", status: "PUBLISHED", isPinned: true, isDeleted: false, createdAt: ago(3), user: u("deniz.k"), mediaCount: 0, linkUrl: null, linkPreviewHiddenByMod: false, previewHasImage: false, flair: null },
          { id: "p2", title: "Best budget GPS watch in 2026?", status: "PUBLISHED", isPinned: false, isDeleted: false, createdAt: ago(9), user: u("aylin"), mediaCount: 0, linkUrl: "https://example.com/gps-watches", linkPreviewHiddenByMod: false, previewHasImage: true, flair: null },
          { id: "p9", title: "50% off running shoes — this week only!!!", status: "REMOVED", isPinned: false, isDeleted: true, createdAt: ago(30), user: u("shoe.deals"), mediaCount: 2, linkUrl: null, linkPreviewHiddenByMod: false, previewHasImage: false, flair: null },
        ]}
        comments={[
          { id: "cm1", body: "If you can't do sub-5 you shouldn't even call yourself a runner.", isDeleted: false, createdAt: ago(5), user: u("pace.police"), post: { id: "p1", title: "Sunday long run — who's in?" } },
          { id: "cm2", body: "Count me in! I'll bring the coffee ☕", isDeleted: false, createdAt: ago(4), user: u("selin"), post: { id: "p1", title: "Sunday long run — who's in?" } },
        ]}
        restrictions={[
          { id: "rs1", type: "MUTE", reason: "Heated comments in the pace thread", expiresAt: new Date(base + 2 * 86_400_000), createdAt: ago(20), user: { ...u("hothead"), id: "u7" }, moderator: u("deniz.k") },
          { id: "rs2", type: "BAN", reason: "Spam bot", expiresAt: null, createdAt: ago(70), user: { ...u("spam.bot.42"), id: "u8" }, moderator: u("selin") },
        ]}
        modLogs={[
          { id: "l1", action: "REMOVE_POST", details: null, createdAt: ago(1), moderator: u("deniz.k"), targetUser: null, targetPost: { title: "50% off running shoes — this week only!!!" }, targetComment: null },
          { id: "l2", action: "MUTE_USER", details: null, createdAt: ago(2), moderator: u("deniz.k"), targetUser: u("hothead"), targetPost: null, targetComment: null },
          { id: "l3", action: "PIN_POST", details: null, createdAt: ago(3), moderator: u("selin"), targetUser: null, targetPost: { title: "Sunday long run — who's in?" }, targetComment: null },
          { id: "l4", action: "ASSIGN_MODERATOR", details: null, createdAt: ago(50), moderator: u("deniz.k"), targetUser: u("selin"), targetPost: null, targetComment: null },
        ]}
        rules={[
          { id: "r1", title: "Be kind to every pace", description: "Nobody gets left behind. Encourage, don't judge.", displayOrder: 1 },
          { id: "r2", title: "Share routes responsibly", description: "Don't post private addresses or live locations.", displayOrder: 2 },
          { id: "r3", title: "No spam or ads", description: null, displayOrder: 3 },
        ]}
        flairs={[{ id: "flair-guide", name: "Guide", colorHex: "#A66BFF" }]}
        moderators={[
          { userId: "u1", canManageSettings: true, canManagePosts: true, canRestrictUsers: true, user: u("deniz.k") },
          { userId: "u4", canManageSettings: false, canManagePosts: true, canRestrictUsers: true, user: u("selin"), isLeaving: true },
        ]}
      />

      <CommunityTheme name="runners" color={null} className="mx-auto max-w-md px-4 pb-16">
        <h2 className="mb-3 font-display text-lg font-semibold">Schedule event form</h2>
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <CreateEventForm communityId="c1" communityName="runners" onCancel={() => {}} />
        </div>
      </CommunityTheme>

      <EvidencePreview />
    </div>
  );
}
