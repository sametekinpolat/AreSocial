"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, FileText, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { PageHeader } from "@/components/ui/page-header";
import { RelativeTime } from "@/components/ui/relative-time";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Avatar } from "@/components/ui/avatar";
import { CommentScore } from "@/components/comments/comment-score";
import { PostCard } from "@/components/post/post-card";
import { UserLink } from "@/components/user/user-link";
import { appendPage, mergeFirstPage } from "@/hooks/use-infinite-feed";
import { useOptimisticSave } from "@/hooks/use-optimistic-save";
import { getSavedCommentsAction, getSavedPostsAction, setCommentSavedAction } from "@/actions/saved";
import { callAction } from "@/lib/call-action";
import type { Dated } from "@/lib/dated";
import { cn, slugify } from "@/lib/utils";
import type { Page, SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { ServiceResult } from "@aresocial/shared/result";

type Tab = "posts" | "comments";

/**
 * A Saved list that loads older items on request and drops an item once
 * it's unsaved or deleted. `load` fetches the batch after `cursor`. When the
 * server sends the first batch again (after a change), it's merged in and the
 * older batches stay (#367).
 */
function usePagedList<T extends { id: string }>(
  first: Page<T>,
  load: (cursor: string) => Promise<ServiceResult<Page<T>>>
) {
  const [page, setPage] = useState(first);
  const [seen, setSeen] = useState(first);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (seen !== first) {
    setSeen(first);
    // Without a cursor the fresh batch is the whole list, so nothing older is left to keep.
    setPage((prev) => (first.nextCursor === null ? first : mergeFirstPage(prev, first)));
  }

  const more = () =>
    startTransition(async () => {
      const cursor = page.nextCursor;
      if (!cursor) return;
      const result = await callAction(() => load(cursor));
      if (!result.ok) return setError(result.error);
      setError(null);
      setPage((prev) =>
        // Skip the batch if the list changed while it was loading.
        prev.nextCursor === cursor ? { items: appendPage(prev.items, result.data.items), nextCursor: result.data.nextCursor } : prev
      );
    });

  const remove = (id: string) => setPage((prev) => ({ ...prev, items: prev.items.filter((item) => item.id !== id) }));

  return { ...page, error, isPending, more, remove };
}

function LoadMore({ show, pending, onClick }: { show: boolean; pending: boolean; onClick: () => void }) {
  if (!show) return null;
  return (
    <div className="flex justify-center pt-1">
      <Button variant="ghost" size="sm" disabled={pending} onClick={onClick}>
        {pending ? "Loading…" : "Show older"}
      </Button>
    </div>
  );
}

function SavedCommentRow({ comment, onUnsaved }: { comment: SavedCommentItem & Dated; onUnsaved: () => void }) {
  const { saved, toggle, isPending } = useOptimisticSave({
    id: comment.id,
    asOf: comment.asOf,
    isSaved: true,
    send: (next) => setCommentSavedAction(comment.id, next),
    onChange: (next) => !next && onUnsaved(),
  });
  const postHref = `/communities/${comment.communityName}/comments/${comment.postId}/${slugify(comment.postTitle)}`;

  return (
    <Item
      leading={<Avatar name={comment.authorHandle} src={comment.authorImage} size="sm" />}
      actions={
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggle}
          disabled={isPending}
          aria-pressed={saved}
          aria-label={saved ? "Unsave comment" : "Save comment"}
          className={cn(saved && "text-tint-text")}
        >
          {saved ? <BookmarkCheck /> : <Bookmark />}
        </Button>
      }
    >
      <ItemMeta className="mt-0">
        <Link href={`/communities/${comment.communityName}`} className="font-semibold text-fg-muted hover:text-fg">
          c/{comment.communityName}
        </Link>
        <MetaDot />
        <UserLink username={comment.authorUsername} label={comment.authorHandle} className="hover:text-fg" />
        <MetaDot />
        <RelativeTime date={comment.createdAt} />
      </ItemMeta>
      <Link
        href={postHref}
        className="mt-1 block text-sm font-semibold leading-snug text-fg-muted hover:text-fg hover:underline"
      >
        on “{comment.postTitle}”
      </Link>
      <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-[15px]">{comment.body}</p>
      <ItemMeta>
        <CommentScore comment={comment} />
      </ItemMeta>
    </Item>
  );
}

export function SavedPageClient({
  posts: firstPosts,
  comments: firstComments,
}: {
  posts: Page<FeedPostData & Dated>;
  comments: Page<SavedCommentItem & Dated>;
}) {
  const [tab, setTab] = useState<Tab>("posts");
  const posts = usePagedList(firstPosts, getSavedPostsAction);
  const comments = usePagedList(firstComments, getSavedCommentsAction);

  const tabs: SegmentedOption<Tab>[] = [
    { value: "posts", label: "Posts", icon: FileText },
    { value: "comments", label: "Comments", icon: MessageCircle },
  ];
  const list = tab === "posts" ? posts : comments;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-12 pt-4 sm:px-6 md:pt-8">
      <PageHeader title="Saved" description="Only you can see what you've saved." />

      <div className="mb-4">
        <SegmentedControl aria-label="Saved items" tone="tint" options={tabs} value={tab} onChange={setTab} />
      </div>

      {list.error && <InlineAlert tone="danger" className="mb-3">{list.error}</InlineAlert>}

      {tab === "posts" &&
        (posts.items.length === 0 ? (
          <EmptyState
            icon={<Bookmark />}
            title="No saved posts yet"
            description="Tap Save on a post to keep it here for later."
          />
        ) : (
          <div className="space-y-3">
            {posts.items.map((post, i) => (
              <PostCard
                key={post.id}
                post={post}
                index={i}
                onSavedChange={(saved) => !saved && posts.remove(post.id)}
                onDeleted={() => posts.remove(post.id)}
              />
            ))}
          </div>
        ))}

      {tab === "comments" &&
        (comments.items.length === 0 ? (
          <EmptyState
            icon={<Bookmark />}
            title="No saved comments yet"
            description="Save a comment from its menu to keep it here."
          />
        ) : (
          <ItemList>
            {comments.items.map((comment) => (
              <SavedCommentRow key={comment.id} comment={comment} onUnsaved={() => comments.remove(comment.id)} />
            ))}
          </ItemList>
        ))}

      <div className="mt-3">
        <LoadMore show={!!list.nextCursor} pending={list.isPending} onClick={list.more} />
      </div>
    </div>
  );
}
