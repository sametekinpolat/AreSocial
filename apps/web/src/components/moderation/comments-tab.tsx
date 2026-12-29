"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import type { ModerationCommentsResponse } from "@aresocial/shared/api";
import { getModeratedCommentsAction, removeCommentAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useModAction } from "@/hooks/use-mod-action";
import { commentPath } from "@/lib/utils";
import { MetaDot, ItemMeta, Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName, formatShortDate } from "@/lib/format";
import { ModList, useModList } from "./mod-list";
import { NoPermission, UserAvatar } from "./mod-ui";
import { RemovalForm } from "./removal-form";
import { RemovedList } from "./removed-list";

type Comment = ModerationCommentsResponse["items"][number];

type CommentsTabProps = {
  communityId: string;
  communityName: string;
  /** A new value each time the server sends the page, so the list is read again. */
  version: unknown;
  canManagePosts: boolean;
};

/** Both filters cover the whole community, a page at a time (#463). Every action here refreshes the list (#367). */
export function CommentsTab({ communityId, communityName, version, canManagePosts }: CommentsTabProps) {
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const { message, isPending: isSending, run, explainClosed } = useModAction();
  const load = canManagePosts && filter === "all" ? getModeratedCommentsAction : null;
  const list = useModList<Comment, ModerationCommentsResponse>(communityId, load, version);
  const isPending = isSending || list.isRefreshing;

  // Someone else removed the comment whose form is open.
  if (removingId && !isPending && list.items && !list.items.some((c) => c.id === removingId && !c.isDeleted)) {
    setRemovingId(null);
    explainClosed("comment");
  }

  if (!canManagePosts) return <NoPermission what="comments" />;

  const handleRemove = (commentId: string, reason: string | undefined) =>
    run(() => removeCommentAction(commentId, communityId, reason), "Comment removed.", () => setRemovingId(null));

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Filter comments"
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setRemovingId(null);
        }}
        options={[
          { value: "all", label: "All" },
          { value: "removed", label: "Removed" },
        ]}
      />

      <ActionAlert message={message} />

      {filter === "removed" ? (
        <RemovedList what="comment" communityId={communityId} communityName={communityName} version={version} isPending={isPending} run={run} />
      ) : (
        <ModList list={list} label="Loading comments" empty={<EmptyState size="sm" icon={<MessageSquare />} title="No comments here" />}>
          <ItemList>
            {list.items?.map((comment) => (
              <Item
                key={comment.id}
                muted={comment.isDeleted}
                leading={<UserAvatar user={comment.user} />}
                actions={
                  !comment.isDeleted && removingId !== comment.id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => setRemovingId(comment.id)}
                      className="text-danger hover:bg-danger-soft hover:text-danger max-sm:w-full"
                    >
                      <Trash2 />
                      Remove
                    </Button>
                  ) : null
                }
                footer={
                  removingId === comment.id ? (
                    <RemovalForm
                      id={comment.id}
                      what="comment"
                      isPending={isPending}
                      onConfirm={(reason) => handleRemove(comment.id, reason)}
                      onCancel={() => setRemovingId(null)}
                    />
                  ) : null
                }
              >
                <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm">{comment.body}</p>
                <ItemMeta>
                  <span>{displayName(comment.user)}</span>
                  <MetaDot />
                  <span>{formatShortDate(comment.createdAt)}</span>
                  <MetaDot />
                  <Link
                    href={commentPath(communityName, comment.post.id, comment.post.title, comment.id)}
                    className="max-w-[16rem] truncate hover:text-fg hover:underline"
                  >
                    on “{comment.post.title}”
                  </Link>
                  {comment.isDeleted && <Chip tone="danger">Removed</Chip>}
                </ItemMeta>
              </Item>
            ))}
          </ItemList>
        </ModList>
      )}
    </div>
  );
}
