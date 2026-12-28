"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileText, Images, MessageSquare, Undo2 } from "lucide-react";
import type { ModerationRemovedComment, ModerationRemovedPost, Page } from "@aresocial/shared/api";
import type { ServiceResult } from "@aresocial/shared/result";
import { getRemovedCommentsAction, getRemovedPostsAction, restoreContentAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Item, ItemList, ItemMeta, MetaDot } from "@/components/ui/item-list";
import { LoadMore } from "@/components/ui/load-more";
import { RetryAlert } from "@/components/ui/retry-alert";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import type { useModAction } from "@/hooks/use-mod-action";
import { callAction } from "@/lib/call-action";
import { displayName, formatShortDate } from "@/lib/format";
import { commentPath } from "@/lib/utils";
import { HiddenPhotos } from "./hidden-photos";
import { UserAvatar } from "./mod-ui";
import { RestoreForm } from "./removal-form";

type Removed = ModerationRemovedPost | ModerationRemovedComment;

/**
 * What moderators removed, latest first, with "Restore" (#454). It loads when
 * the filter opens, and again whenever the page is sent anew (`version`), so
 * it shows what the server has after every action.
 */
export function RemovedList({
  what,
  communityId,
  communityName,
  version,
  isPending,
  run,
}: {
  what: "post" | "comment";
  communityId: string;
  /** For the link from a comment to its post. */
  communityName?: string;
  version: unknown;
  isPending: boolean;
  run: ReturnType<typeof useModAction>["run"];
}) {
  const [items, setItems] = useState<Removed[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  // Every page asked for so far is read again, so nothing in the list is older than the rest.
  useEffect(() => {
    let live = true;
    const load = (cursor: string | null): Promise<ServiceResult<Page<Removed>>> =>
      what === "post" ? getRemovedPostsAction(communityId, cursor) : getRemovedCommentsAction(communityId, cursor);
    void (async () => {
      const read: Removed[] = [];
      let cursor: string | null = null;
      for (let i = 0; i < pages && (i === 0 || cursor); i++) {
        const after: string | null = cursor;
        const result: ServiceResult<Page<Removed>> = await callAction(() => load(after));
        if (!live) return;
        if (!result.ok) {
          setError(result.error);
          setIsLoading(false);
          return;
        }
        read.push(...result.data.items);
        cursor = result.data.nextCursor;
      }
      setItems(read);
      setNextCursor(cursor);
      setError(null);
      setIsLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [what, communityId, version, pages, attempt]);

  if (!items) {
    return error ? (
      <RetryAlert
        onRetry={() => {
          setError(null);
          setAttempt((n) => n + 1);
        }}
      >
        {error}
      </RetryAlert>
    ) : (
      <LoadingRegion label={`Loading removed ${what}s`} className="space-y-3">
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
      </LoadingRegion>
    );
  }
  if (items.length === 0) {
    return <EmptyState size="sm" icon={what === "post" ? <FileText /> : <MessageSquare />} title={`No removed ${what}s`} />;
  }

  return (
    <div className="space-y-4">
      <ItemList>
        {items.map((item) => {
          const { removal } = item;
          const post = "title" in item ? item : null;
          const comment = "post" in item ? item : null;
          return (
            <Item
              key={item.id}
              muted
              leading={<UserAvatar user={item.user} />}
              actions={
                <>
                  {post && post.mediaCount > 0 && (
                    <Button
                      size="sm"
                      variant="soft"
                      aria-expanded={viewing === item.id}
                      onClick={() => setViewing(viewing === item.id ? null : item.id)}
                      className="max-sm:flex-1"
                    >
                      <Images />
                      {viewing === item.id ? "Hide photos" : "View photos"}
                    </Button>
                  )}
                  {!removal.blocked && restoring !== item.id && (
                    <Button size="sm" variant="soft" disabled={isPending} onClick={() => setRestoring(item.id)} className="max-sm:flex-1">
                      <Undo2 />
                      Restore
                    </Button>
                  )}
                </>
              }
              footer={
                restoring === item.id || viewing === item.id ? (
                  <div className="space-y-3">
                    {viewing === item.id && <HiddenPhotos postId={item.id} />}
                    {restoring === item.id && (
                      <RestoreForm
                        id={item.id}
                        what={what}
                        isPending={isPending}
                        onConfirm={(reason) =>
                          run(
                            () => restoreContentAction(what, item.id, communityId, reason),
                            what === "post" ? "Post restored." : "Comment restored.",
                            () => {
                              setRestoring(null);
                              setItems((shown) => shown?.filter((i) => i.id !== item.id) ?? null);
                            }
                          )
                        }
                        onCancel={() => setRestoring(null)}
                      />
                    )}
                  </div>
                ) : null
              }
            >
              {post && <p className="break-words font-semibold leading-snug">{post.title}</p>}
              {(item.body || post?.linkUrl) && (
                <p className="mt-1 max-h-80 overflow-y-auto whitespace-pre-wrap break-words text-sm">
                  {[item.body, post?.linkUrl].filter(Boolean).join("\n\n")}
                </p>
              )}
              <ItemMeta>
                <span>{displayName(item.user)}</span>
                <MetaDot />
                <span>{formatShortDate(item.createdAt)}</span>
                {comment && (
                  <>
                    <MetaDot />
                    <Link
                      href={commentPath(communityName!, comment.post.id, comment.post.title, comment.id)}
                      className="max-w-[16rem] truncate hover:text-fg hover:underline"
                    >
                      on “{comment.post.title}”
                    </Link>
                  </>
                )}
                <Chip tone="danger">
                  Removed {formatShortDate(removal.at)} by {removal.byTeam ? "the AreSocial team" : displayName(removal.by, "a moderator")}
                </Chip>
              </ItemMeta>
              {removal.blocked && <p className="mt-1 text-xs text-fg-muted">{removal.blocked}</p>}
            </Item>
          );
        })}
      </ItemList>
      {error ? (
        <RetryAlert onRetry={() => setAttempt((n) => n + 1)}>{error}</RetryAlert>
      ) : (
        <LoadMore
          show={nextCursor !== null}
          pending={isLoading}
          onClick={() => {
            setIsLoading(true);
            setPages((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
