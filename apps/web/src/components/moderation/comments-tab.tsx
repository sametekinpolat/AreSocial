"use client";

import { toast } from "@/components/ui/toast";
import Link from "next/link";
import { useState, useTransition } from "react";
import { MessageSquare, Trash2 } from "lucide-react";
import { removeCommentAction } from "@/actions/moderation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { callAction } from "@/lib/call-action";
import { slugify } from "@/lib/utils";
import { MetaDot, ItemMeta, Item, ItemList } from "@/components/ui/item-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ActionAlert, type ActionMessage } from "@/components/ui/inline-alert";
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

export function CommentsTab({ communityId, communityName, comments: initial, canManagePosts }: CommentsTabProps) {
  const [comments, setComments] = useState(initial);
  const [filter, setFilter] = useState<"all" | "removed">("all");
  const [message, setMessage] = useState<ActionMessage>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!canManagePosts) return <NoPermission what="comments" />;

  const displayed = comments.filter((c) => (filter === "removed" ? c.isDeleted : true));

  function handleRemove(commentId: string, reason: string | undefined) {
    setMessage(null);
    startTransition(async () => {
      const result = await callAction(() => removeCommentAction(commentId, communityId, reason));
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, isDeleted: true } : c)));
      setRemovingId(null);
      toast.success(result.success ?? "Comment removed.");
    });
  }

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
