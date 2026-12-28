"use client";

import { GLOBAL_MODERATOR_BADGE } from "@aresocial/shared/badges";
import { useState } from "react";
import { CommunitiesPageClient } from "@/components/communities/communities-page-client";
import { NOTHING_HIDDEN } from "@aresocial/shared/validations/profile-privacy";
import { UserProfileClient } from "@/components/user-profile-client";
import { CreateCommunityForm } from "@/components/communities/create-community-form";
import type { PostCardData } from "@/components/post/post-card";
import type { Dated } from "@/lib/dated";
import { PostPageClient } from "@/components/post/post-page-client";
import { MOCK_PHOTOS, SAMPLE_DOC, rich } from "./sample-content";
import type { CommentData } from "@/lib/comments";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import type { NotificationPage, SerializedNotification } from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import { InboxHeader } from "@/components/messages/messages-shell";
import { SettingsShell } from "@/components/settings/settings-shell";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toast";
import {
  CommunitiesLoading,
  CommunityLoading,
  CommunitySettingsLoading,
  ConversationLoading,
  HomeLoading,
  InboxLoading,
  ModerationLoading,
  NotificationsLoading,
  PageLoading,
  PostLoading,
  ProfileLoading,
  SavedLoading,
  SearchLoading,
  SettingsLoading,
} from "@/components/loading/page-skeletons";

const COMMUNITIES = [
  { name: "runners", description: "Early birds, trail lovers and coffee after every run. All paces welcome.", members: 1240, posts: 312 },
  { name: "webdev", description: "Frameworks, CSS crimes and shipping on Fridays.", members: 3890, posts: 1022 },
  { name: "foodies", description: "Recipes, street food finds and the occasional kitchen disaster.", members: 980, posts: 220 },
  { name: "photography", description: "Golden hour, gear talk and honest critique.", members: 2210, posts: 640 },
  { name: "boardgames", description: null, members: 140, posts: 18 },
  { name: "night_owls", description: "For everyone awake at 3am. Be nice, be quiet.", members: 77, posts: 9 },
];

/** Mock communities list (dev styleguide only). */
export function CommunitiesPreview() {
  const [base] = useState(() => Date.now());
  const items = COMMUNITIES.map((c, i) => ({
    id: `c${i}`,
    name: c.name,
    description: c.description,
    memberCount: c.members,
    postCount: c.posts,
    isNsfw: false,
    createdAt: new Date(base - i * 9 * 86_400_000).toISOString(),
    isMember: i === 0 || i === 3,
    isOwner: false,
    isClosed: false,
  }));
  return (
    <>
    <CommunitiesPageClient
      initial={{
        popular: { items: [...items].sort((a, b) => b.memberCount - a.memberCount), nextCursor: null },
        new: { items, nextCursor: null },
      }}
      joined={items.filter((c) => c.isMember)}
    />
      <section className="mx-auto max-w-md px-4 pb-16">
        <h2 className="mb-3 font-display text-lg font-semibold">New community form</h2>
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <CreateCommunityForm initialName="Trail_Running" />
        </div>
      </section>
    </>
  );
}

/** Mock profile (dev styleguide only). */
export function ProfilePreview({ posts }: { posts: (PostCardData & Dated)[] }) {
  const [base] = useState(() => Date.now());
  return (
    <UserProfileClient
      user={{
        id: "u1",
        username: "deniz.k",
        displayName: "Deniz Kaya",
        image: null,
        bannerImageUrl: null,
        postKarma: 1830,
        commentKarma: 642,
        createdAt: new Date(Date.UTC(2025, 8, 14)).toISOString(),
      }}
      isOwnProfile={false}
      viewerHasBlocked={false}
      viewerJoinedIds={["c0"]}
      hidden={NOTHING_HIDDEN}
      hiddenFromOthers={{ ...NOTHING_HIDDEN, comments: true }}
      stats={{ posts: posts.length, comments: 2, communities: 2 }}
      posts={{ items: posts, nextCursor: null }}
      comments={{ nextCursor: null, items: [
        { asOf: base, id: "m1", body: "Count me in! I'll bring the coffee ☕ and a spare headlamp for anyone who needs one.", score: 24, createdAt: new Date(base - 2 * 3_600_000).toISOString(), postId: "p1", postTitle: "Sunday long run — who's in?", communityName: "runners", authorImage: null },
        { asOf: base, id: "m2", body: "Honestly the 50mm f/1.8 is still the best money you can spend.", score: -3, createdAt: new Date(base - 30 * 3_600_000).toISOString(), postId: "p2", postTitle: "First prime lens?", communityName: "photography", authorImage: null },
      ] }}
      communities={[
        { id: "c0", name: "runners", description: COMMUNITIES[0].description, memberCount: 1240 },
        { id: "c3", name: "photography", description: COMMUNITIES[3].description, memberCount: 2210 },
      ]}
      badges={[
        { id: "b1", name: "Lecturer", description: "Verified university staff: lecturer.", icon: "book-open", color: "tint", category: "UNIVERSITY_STAFF" },
        GLOBAL_MODERATOR_BADGE,
      ]}
      moderates={[
        { name: "runners", role: "owner" },
        { name: "photography", role: "moderator" },
      ]}
    />
  );
}

/** Mock post page with a deep comment thread (dev styleguide only). */
export function PostPreview({ post }: { post: PostCardData & Dated }) {
  const [base] = useState(() => Date.now());
  const ago = (h: number) => new Date(base - h * 3_600_000).toISOString();
  const c = (
    id: string,
    parent: string | null,
    author: string,
    body: string,
    up: number,
    hours: number,
    extra: Partial<CommentData> = {}
  ): CommentData & Dated => ({
    asOf: base,
    id,
    body,
    content: null,
    isPinned: false,
    isDeleted: false,
    removedByMod: false,
    upvotes: up,
    downvotes: 0,
    createdAt: ago(hours),
    parentCommentId: parent,
    authorId: author,
    authorHandle: author,
    authorUsername: author,
    authorImage: null,
    authorKarma: up * 13,
    myVote: null,
    isSaved: false,
    isHidden: false,
    isUnavailable: false,
    replyCount: 0,
    ...extra,
  });

  return (
    <PostPageClient
      post={{ ...post, ...rich(SAMPLE_DOC), media: { kind: "photos", photos: MOCK_PHOTOS }, commentCount: 9 }}
      community={{
        id: "c0",
        name: post.communityName,
        description: COMMUNITIES[0].description,
        createdAt: new Date(Date.UTC(2025, 2, 3)).toISOString(),
        memberCount: 1240,
        rules: [
          { id: "r1", title: "Be kind to every pace", description: "No shaming slow runners. Everyone started somewhere." },
          { id: "r2", title: "Events need a start point", description: null },
        ],
      }}
      isMember={false}
      isBanned={false}
      isOwner={false}
      currentUserId="me"
      viewerHandle="me"
      comments={{
        nextCursor: null,
        items: [
          c("k1", null, "mod_ana", "Pinned: please RSVP so we know how many coffees to order ☕", 31, 5, { isPinned: true }),
          c("k2", null, "lena.r", "Count me in! Is the lighthouse loop paved the whole way?", 18, 4),
          c("k3", "k2", post.authorHandle, "Yes, paved — only the last 200 m is gravel.", 12, 3.5, { authorId: post.authorId }),
          c("k4", "k3", "lena.r", "Perfect, my road shoes it is.", 6, 3),
          c("k5", "k4", "me", "Same here. **See you there!**", 4, 2.5, { myVote: 1, isSaved: true }),
          c("k6", "k5", "tomas", "Bring a headlamp, it's still dark at 6:30.", 3, 2),
          c("k7", "k6", "lena.r", "Good call, packing one now.", 2, 1.5),
          c("k8", null, "x", "", 0, 3.2, { isDeleted: true, body: null }),
          c("k9", "k8", "tomas", "Whatever that was, I'm in too 😄", 5, 3),
          c("k10", null, "spammy", "buy my shoes", 0, 1, { isHidden: true }),
        ],
      }}
    />
  );
}

/** Mock notifications covering every kind. */
function sampleNotifications(base: number): NotificationPage {
  const ago = (h: number) => new Date(base - h * 3_600_000).toISOString();
  const n = (id: string, type: SerializedNotification["type"], hours: number, extra: Partial<SerializedNotification> = {}): SerializedNotification => ({
    id,
    type,
    summary: "",
    isRead: false,
    createdAt: ago(hours),
    actorHandle: null,
    actorImage: null,
    postId: null,
    postTitle: null,
    postUnavailable: false,
    communityName: null,
    commentId: null,
    inviteCommunityName: null,
    inviteId: null,
    inviteStatus: null,
    excerpt: null,
    reportCount: null,
    reportCategory: null,
    siteWide: false,
    badgeName: null,
    note: null,
    moderation: null,
    role: null,
    conversationId: null,
    href: null,
    ...extra,
    actorUsername: extra.actorUsername ?? extra.actorHandle ?? null,
  });
  const post = { postId: "p1", postTitle: "Who's up for a sunrise run along the coast this Saturday?", communityName: "runners", href: "/styleguide" };

  const items = [
    n("n1", "REPLY", 0.2, { ...post, actorHandle: "lena.r", commentId: "k2", excerpt: "Count me in! Is the **lighthouse loop** paved the whole way? I only have road shoes and I'd rather not twist an ankle before the half marathon next month." }),
    n("n2", "COMMUNITY_INVITE", 1.5, { actorHandle: "mod_ana", inviteCommunityName: "night_owls", inviteId: "i1", inviteStatus: "PENDING", href: "/styleguide" }),
    n("n3", "MENTION", 5, { ...post, actorHandle: "tomas", excerpt: "@deniz.k knows the route best — ask them." }),
    n("n4", "COMMUNITY_EVENT", 30, { ...post, communityName: "photography", postTitle: "Golden hour photo walk", isRead: true }),
    n("n5", "COMMUNITY_INVITE", 50, { actorHandle: "kai", inviteCommunityName: "boardgames", inviteId: "i2", inviteStatus: "ACCEPTED", isRead: true }),
    n("n14", "COMMUNITY_INVITE", 24 * 35, { actorHandle: "kai", inviteCommunityName: "film_club", inviteId: "i3", inviteStatus: "EXPIRED", isRead: true }),
    n("n6", "REPLY", 24 * 12, { ...post, actorHandle: "spammy_but_long_username", isRead: true, excerpt: "Great post!" }),
    n("n7", "DIRECT_MESSAGE", 24 * 40, { actorHandle: "lena.r", isRead: true }),
    n("n8", "URGENT_REPORT", 0.2, { communityName: "runners", reportCategory: "VIOLENCE", href: "/styleguide" }),
    n("n9", "REPORTS", 3, { communityName: "runners", reportCount: 3, href: "/styleguide" }),
    n("n10", "BADGE_REVOKED", 24 * 3, { badgeName: "Lecturer", note: "You no longer teach at the university.", isRead: true }),
    n("n11", "COMMUNITY_DELETED", 24 * 4, { communityName: "night_owls", isRead: true }),
    n("n13", "MODERATION", 6, {
      communityName: "runners",
      postTitle: "Cheap race numbers, message me",
      note: "Breaks rule 2: no selling.",
      moderation: { removed: "post", restriction: { type: "MUTE", until: new Date(base + 7 * 86_400_000).toISOString() }, lifted: null, byTeam: false },
      href: "/styleguide",
    }),
    n("n14", "MODERATION", 24 * 5, { communityName: "night_owls", moderation: { removed: null, restriction: null, lifted: "BAN", byTeam: true }, isRead: true, href: "/styleguide" }),
    n("n15", "COMMUNITY_ROLE", 8, { communityName: "boardgames", role: { change: "OWNER_LEFT" }, href: "/styleguide" }),
    // About posts that are gone (#472).
    n("n16", "REPLY", 7, { actorHandle: "tomas", communityName: "runners", postUnavailable: true, href: "/styleguide" }),
    n("n17", "COMMUNITY_EVENT", 9, { communityName: "photography", postUnavailable: true, isRead: true, href: "/styleguide" }),
    // A type this build doesn't know (#444).
    n("n12", "JOIN_REQUEST" as SerializedNotification["type"], 1, { summary: "Someone asked to join your community." }),
  ];
  return { items, unread: items.filter((item) => !item.isRead).length, nextCursor: "older", newest: ago(0.2) };
}

/** The notifications page (dev styleguide only). */
export function NotificationsPreview() {
  // Made once: the page starts over when it's given another list (#380).
  const [notifications] = useState(() => sampleNotifications(Date.now()));
  return <NotificationsClient filter="all" notifications={notifications} />;
}

const SKELETONS = {
  home: HomeLoading,
  communities: CommunitiesLoading,
  community: CommunityLoading,
  post: PostLoading,
  profile: ProfileLoading,
  notifications: NotificationsLoading,
  moderation: ModerationLoading,
  "community settings": CommunitySettingsLoading,
  saved: SavedLoading,
  search: SearchLoading,
  settings: () => (
    <SettingsShell section="profile" onSectionChange={() => {}}>
      <SettingsLoading />
    </SettingsShell>
  ),
  messages: () => (
    <div className="mx-auto flex h-[560px] max-w-6xl overflow-hidden border border-line bg-surface md:rounded-card">
      <div className="flex w-80 shrink-0 flex-col border-r border-line max-md:hidden">
        <InboxHeader />
        <InboxLoading />
      </div>
      <ConversationLoading />
    </div>
  ),
  other: PageLoading,
} as const;

/** Toast triggers + every page loading screen (dev styleguide only). */
export function FeedbackPreview() {
  const [page, setPage] = useState<keyof typeof SKELETONS>("home");
  const Loading = SKELETONS[page];
  return (
    <div className="pb-16">
      <section className="mx-auto max-w-[1080px] px-4 pt-6 sm:px-6">
        <h2 className="font-display text-lg font-semibold">Toasts</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="soft" onClick={() => toast.success("Joined c/runners")}>Success</Button>
          <Button variant="soft" onClick={() => toast.error("You must be logged in to vote.")}>Error</Button>
          <Button variant="soft" onClick={() => toast.info("Invite declined")}>Info</Button>
          <Button
            variant="soft"
            onClick={() => toast.success("Report sent", { description: "Thanks — the moderators will take a look." })}
          >
            With description
          </Button>
          <Button
            variant="soft"
            onClick={() => toast({ title: "Post deleted", tone: "info", action: { label: "Undo", onClick: () => toast.success("Restored") } })}
          >
            With action
          </Button>
        </div>
        <h2 className="mt-8 font-display text-lg font-semibold">Loading screens</h2>
        <div className="mt-3">
          <SegmentedControl
            aria-label="Loading screen"
            value={page}
            onChange={setPage}
            options={Object.keys(SKELETONS).map((k) => ({ value: k as keyof typeof SKELETONS, label: k[0].toUpperCase() + k.slice(1) }))}
          />
        </div>
      </section>
      <div className="mt-6 border-y border-dashed border-line-strong py-4">
        <Loading />
      </div>
    </div>
  );
}
