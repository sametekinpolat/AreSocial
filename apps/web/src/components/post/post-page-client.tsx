"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Flame, History, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatTile } from "@/components/ui/stat-tile";
import { AuthPrompt } from "@/components/auth/auth-prompt";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { CommunityTheme } from "@/components/community/community-theme";
import { CommunityRulesCard, type CommunityRule } from "@/components/community/community-rules";
import { JoinButton } from "@/components/community/join-button";
import { PostCard, type PostCardData } from "@/components/post/post-card";
import { CommentComposer } from "@/components/comments/comment-composer";
import { CommentThread } from "@/components/comments/comment-thread";
import { useMembership } from "@/hooks/use-membership";
import { buildCommentTree, type CommentSort, type DatedCommentsPage } from "@/lib/comments";
import { useCommentList } from "@/hooks/use-comment-list";
import type { Dated } from "@/lib/dated";
import { formatCount, formatMonthYear } from "@/lib/format";
import { slugify } from "@/lib/utils";

export type PostPageCommunity = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  memberCount: number;
  rules: CommunityRule[];
};

const SORT_OPTIONS = [
  { value: "best", label: "Best", icon: Flame },
  { value: "new", label: "New", icon: Clock },
  { value: "old", label: "Old", icon: History },
] satisfies { value: CommentSort; label: string; icon: typeof Flame }[];

/**
 * Post page: the post in full, its comment thread, and (on desktop) the
 * community's about + rules beside it. Themed in the community's colour.
 */
export function PostPageClient({
  post,
  comments: initialComments,
  community,
  isMember,
  isBanned,
  isOwner,
  currentUserId,
  viewerHandle,
}: {
  post: PostCardData & Dated;
  /** The first page of comments (#205). */
  comments: DatedCommentsPage;
  community: PostPageCommunity;
  isMember: boolean;
  isBanned: boolean;
  isOwner: boolean;
  currentUserId: string | null;
  viewerHandle: string | null;
}) {
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const comments = useCommentList(post.id, initialComments);
  const { list, sort } = comments;
  const membership = useMembership(community, isMember);
  const tree = useMemo(() => buildCommentTree(list.items, sort), [list.items, sort]);

  const isLoggedIn = !!currentUserId;
  const showAuth = () => setAuthOpen(true);
  const communityHref = `/communities/${community.name}`;
  const postPath = `${communityHref}/comments/${post.id}/${slugify(post.title)}`;
  const visibleCount = post.commentCount;
  const memberCount = community.memberCount + Number(membership.isMember) - Number(isMember);

  return (
    <CommunityTheme name={community.name}>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-3 pb-10 pt-3 sm:px-4 md:pt-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {/* Back to community (+ join on phones, where the sidebar is hidden) */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href={communityHref}
              className="group flex min-w-0 items-center gap-2.5 rounded-chip py-1 pr-3 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
            >
              <ArrowLeft className="size-5 shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <CommunityAvatar name={community.name} size="xs" />
              <span className="truncate">c/{community.name}</span>
            </Link>
            <JoinButton
              communityName={community.name}
              membership={membership}
              isLoggedIn={isLoggedIn}
              isOwner={isOwner}
              isBanned={isBanned}
              onGuestAction={showAuth}
              className="lg:hidden"
            />
          </div>

          <PostCard
            post={post}
            variant="detail"
            context="community"
            onGuestAction={showAuth}
            onDeleted={() => router.push(communityHref)}
          />

          <section id="comments" aria-labelledby="comments-heading" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <h2 id="comments-heading" className="flex items-center gap-2 font-display text-xl font-bold">
                Comments
                <Chip tone="tint" size="md">
                  {formatCount(visibleCount)}
                </Chip>
              </h2>
              {tree.length > 1 && (
                <SegmentedControl
                  aria-label="Sort comments"
                  options={SORT_OPTIONS}
                  value={sort}
                  onChange={comments.setSort}
                  variant="ghost"
                />
              )}
            </div>

            <CommentComposer
              postId={post.id}
              viewerHandle={viewerHandle}
              onGuestAction={showAuth}
              onSent={comments.addSent}
            />

            {tree.length > 0 ? (
              <div className="rounded-card border border-line bg-surface px-3 pb-3 shadow-card sm:px-4">
                <CommentThread
                  comments={tree}
                  postId={post.id}
                  postPath={postPath}
                  postAuthorId={post.authorId}
                  viewerId={currentUserId}
                  viewerHandle={viewerHandle}
                  onGuestAction={showAuth}
                  onSent={comments.addSent}
                  onDeleted={comments.markDeleted}
                  onMoreReplies={comments.loadReplies}
                  loadingReplies={comments.loadingReplies}
                />
                {list.nextCursor && (
                  <div className="flex justify-center pt-3">
                    <Button type="button" variant="soft" size="sm" disabled={comments.isLoading} onClick={comments.loadMore}>
                      {comments.isLoading ? "Loading…" : "Load more comments"}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                size="sm"
                icon={<MessageCircle />}
                title="No comments yet"
                description="Start the conversation — first replies set the tone."
              />
            )}
          </section>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            <SectionCard
              title={
                <Link href={communityHref} className="flex items-center gap-2.5 hover:text-tint-text">
                  <CommunityAvatar name={community.name} size="sm" />
                  c/{community.name}
                </Link>
              }
            >
              {community.description && (
                <p className="mb-4 text-[15px] leading-relaxed text-fg-muted">{community.description}</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <StatTile tone="tint" label="Members" value={formatCount(memberCount)} />
                <StatTile
                  label="Created"
                  value={<span className="text-base">{formatMonthYear(community.createdAt)}</span>}
                />
              </div>
              <div className="mt-4 flex gap-2">
                <JoinButton
                  communityName={community.name}
                  membership={membership}
                  isLoggedIn={isLoggedIn}
                  isOwner={isOwner}
                  isBanned={isBanned}
                  onGuestAction={showAuth}
                  className="flex-1"
                />
                <Button asChild variant="outline" size="sm" className="flex-1">
                  <Link href={communityHref}>
                    Visit <ArrowRight />
                  </Link>
                </Button>
              </div>
            </SectionCard>
            <CommunityRulesCard rules={community.rules} />
          </div>
        </aside>
      </div>

      <AuthPrompt open={authOpen} onOpenChange={setAuthOpen} />
    </CommunityTheme>
  );
}
