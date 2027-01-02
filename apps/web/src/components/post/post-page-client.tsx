"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Flame, History, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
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
import { CommentSkeleton } from "@/components/loading/skeletons";
import { FeedMore } from "@/components/post/feed-more";
import { useMembership } from "@/hooks/use-membership";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { buildCommentTree, type CommentSort, type DatedCommentsPage, type DatedCommentThread } from "@/lib/comments";
import { useCommentList } from "@/hooks/use-comment-list";
import type { Dated } from "@/lib/dated";
import { formatCount, formatMonthYear } from "@/lib/format";
import { ViewerDate } from "@/components/viewer-clock";
import { cn, commentPath } from "@/lib/utils";
import { linkedCommentId } from "@aresocial/shared/validations/api";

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
  thread = null,
  linkMissing = false,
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
  /** The conversation around the comment a link asked for (#419). */
  thread?: DatedCommentThread | null;
  /** The link asked for a comment that is not on this post. */
  linkMissing?: boolean;
  community: PostPageCommunity;
  isMember: boolean;
  isBanned: boolean;
  isOwner: boolean;
  currentUserId: string | null;
  viewerHandle: string | null;
}) {
  const router = useRouter();
  const mounted = useMountedRef();
  const [authOpen, setAuthOpen] = useState(false);
  const comments = useCommentList(post.id, initialComments, thread);
  const { list, pendingSort } = comments;
  const membership = useMembership(community, isMember);
  const tree = useMemo(() => buildCommentTree(list.items, list.sort, list.linked), [list]);

  const isLoggedIn = !!currentUserId;
  const showAuth = () => setAuthOpen(true);
  const communityHref = `/communities/${community.name}`;
  const commentHref = (id: string) => commentPath(community.name, post.id, post.title, id);
  const visibleCount = post.commentCount;
  const memberCount = community.memberCount + Number(membership.isMember) - Number(isMember);

  // Links shared before #419 end in "#comment-{id}", which the server never sees.
  useEffect(() => {
    const openOldLink = () => {
      const id = linkedCommentId(window.location.hash.match(/^#comment-(.+)$/)?.[1]);
      if (id) router.replace(`${window.location.pathname}?comment=${id}`);
    };
    openOldLink();
    window.addEventListener("hashchange", openOldLink);
    return () => window.removeEventListener("hashchange", openOldLink);
  }, [router]);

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
            onDeleted={() => {
              // Not when you already opened another page.
              if (mounted.current) router.push(communityHref);
            }}
          />

          <section id="comments" aria-labelledby="comments-heading" className="scroll-mt-20 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <h2 id="comments-heading" className="flex items-center gap-2 font-display text-xl font-bold">
                Comments
                <Chip tone="tint" size="md">
                  {formatCount(visibleCount)}
                </Chip>
                {/* Always takes its space, so the sort control doesn't move. */}
                <Loader2 aria-hidden className={cn("size-4 text-fg-muted", pendingSort ? "animate-spin" : "invisible")} />
              </h2>
              <p className="sr-only" aria-live="polite">
                {pendingSort && "Loading comments"}
              </p>
              {tree.length > 1 && (
                <SegmentedControl
                  aria-label="Sort comments"
                  options={SORT_OPTIONS}
                  value={pendingSort ?? list.sort}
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

            {linkMissing && <InlineAlert>This comment doesn&apos;t exist or was removed.</InlineAlert>}

            {tree.length > 0 ? (
              <div aria-busy={!!pendingSort} className="rounded-card border border-line bg-surface px-3 pb-3 shadow-card sm:px-4">
                <CommentThread
                  comments={tree}
                  postId={post.id}
                  commentHref={commentHref}
                  linkedId={list.linked?.at(-1)}
                  postAuthorId={post.authorId}
                  viewerId={currentUserId}
                  viewerHandle={viewerHandle}
                  onGuestAction={showAuth}
                  onSent={comments.addSent}
                  onDeleted={comments.markDeleted}
                  onMoreReplies={comments.loadReplies}
                  loadingReplies={comments.loadingReplies}
                />
                {/* Not while another sort loads: the next page would belong to the old one (#483). */}
                {!pendingSort && (
                  <FeedMore
                    hasMore={!!list.nextCursor}
                    isPending={comments.isLoadingMore}
                    error={comments.moreError}
                    added={comments.added}
                    count={tree.length}
                    onMore={comments.loadMore}
                    noun={{ one: "comment", many: "comments" }}
                    skeleton={
                      <>
                        <CommentSkeleton />
                        <CommentSkeleton />
                      </>
                    }
                    end={null}
                  />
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
          <div className="sticky top-[calc(--spacing(20)+var(--notice-h))] space-y-4">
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
                  value={<span className="text-base"><ViewerDate date={community.createdAt} format={formatMonthYear} /></span>}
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
