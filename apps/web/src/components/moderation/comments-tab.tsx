"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import { removeCommentAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useModAction } from "@/hooks/use-mod-action";
import { slugify } from "@/lib/utils";
import { MetaDot, ItemMeta, Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert } from "@/components/ui/inline-alert";
import { EmptyState } from "@/components/ui/empty-state";
import { displayName, formatShortDate } from "@/lib/format";
import { NoPermission, UserAvatar } from "./mod-ui";
import { RemovalForm } from "./removal-form";

type Comment = {
  id: string;
  body: string;
  isDeleted: boolean;
  createdAt: Date;
  user: { id: string; username: string | null };
  post: { title: string; id: string };
};

type CommentsTabProps = {
  communityId: string;
  communityName: string;
  comments: Comment[];
  canManagePosts: boolean;
};

/** The list is the page's own data: every action here refreshes it, so there is no copy to keep in step (#367). */
export function CommentsTab({ communityId, communityName, comments, canManagePosts }: CommentsTabProps) {
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const { message, isPending, run, explainClosed } = useModAction();

  // Someone else removed the comment whose form is open.
  if (removingId && !isPending && !comments.some((c) => c.id === removingId && !c.isDeleted)) {
    setRemovingId(null);
    explainClosed("comment");
  }

  if (!canManagePosts) return <NoPermission what="comments" />;

  const displayed = comments.filter((c) => (filter === "removed" ? c.isDeleted : true));

  const handleRemove = (commentId: string, reason: string | undefined) =>
    run(() => removeCommentAction(commentId, communityId, reason), "Comment removed.", () => setRemovingId(null));

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label="Filter comments"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All", count: comments.length },
          { value: "removed", label: "Removed", count: comments.filter((c) => c.isDeleted).length },
        ]}
      />

      <ActionAlert message={message} />

      {displayed.length === 0 ? (
        <EmptyState size="sm" icon={<MessageSquare />} title="No comments here" />
      ) : (
        <ItemList>
          {displayed.map((comment) => (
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
                  href={`/communities/${communityName}/comments/${comment.post.id}/${slugify(comment.post.title)}`}
                  className="max-w-[16rem] truncate hover:text-fg hover:underline"
                >
                  on “{comment.post.title}”
                </Link>
                {comment.isDeleted && <Chip tone="danger">Removed</Chip>}
              </ItemMeta>
            </Item>
          ))}
        </ItemList>
      )}
    </div>
  );
}
