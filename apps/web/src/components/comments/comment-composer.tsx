"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { MessageCircle } from "lucide-react";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Avatar } from "@/components/ui/avatar";
import { createCommentAction } from "@/actions/comments";
import { callAction } from "@/lib/call-action";
import type { CommentData } from "@/lib/comments";
import { toast } from "@/components/ui/toast";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { cn } from "@/lib/utils";

/** The editor's code loads only when someone starts writing (#156). */
export const CommentEditor = dynamic(() => import("@/components/comments/comment-editor"), {
  ssr: false,
  loading: () => <div className="h-[9.5rem] rounded-control bg-surface-2" />,
});

/**
 * Comment / reply box (#156): a compact rich-text editor. Guests see a
 * tappable placeholder that calls `onGuestAction` instead. Replies show
 * Cancel and close on success.
 */
export function CommentComposer({
  postId,
  parentCommentId,
  viewerHandle,
  onGuestAction,
  onDone,
  onSent,
  autoFocus,
  className,
}: {
  postId: string;
  parentCommentId?: string;
  /** Logged-in viewer's handle; null for guests. */
  viewerHandle: string | null;
  onGuestAction: () => void;
  /** Reply posted or cancelled. */
  onDone?: () => void;
  /** The new comment, to show in place (#205). */
  onSent?: (comment: CommentData) => void;
  autoFocus?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(!!autoFocus);
  // Remounts the editor empty after a comment is sent.
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isReply = !!parentCommentId;
  // The viewer's own photo (#265), from the session like the top bar, so a
  // new photo shows here as soon as the header does.
  const viewerImage = useSession().data?.user?.image;

  if (!viewerHandle) {
    return (
      <button
        type="button"
        onClick={onGuestAction}
        className={cn(
          "flex w-full items-center gap-3 rounded-card border border-line bg-surface-2 px-4 py-3.5 text-left text-[15px] text-fg-muted transition-colors hover:border-tint-line hover:bg-tint-softer",
          className
        )}
      >
        <MessageCircle className="size-5 text-tint-text" />
        Log in to join the conversation
      </button>
    );
  }

  function submit(content: RichTextDoc) {
    setError(null);
    startTransition(async () => {
      const result = await callAction(() => createCommentAction(postId, content, parentCommentId));
      if (result.error) {
        setError(result.error);
        return;
      }
      if ("comment" in result && result.comment) onSent?.(result.comment);
      setRound((r) => r + 1);
      setOpen(false);
      toast.success(isReply ? "Reply posted" : "Comment posted");
      onDone?.();
    });
  }

  const placeholder = isReply ? "Write a reply…" : "Add a comment…";

  return (
    <div className={cn("flex gap-3", className)}>
      {!isReply && <Avatar name={viewerHandle} src={viewerImage} size="sm" className="mt-1 hidden sm:flex" />}
      <div className="min-w-0 flex-1 space-y-2">
        {open || isReply ? (
          <CommentEditor
            key={round}
            placeholder={placeholder}
            label={isReply ? "Reply" : "Comment"}
            submitLabel={isReply ? "Reply" : "Comment"}
            pendingLabel="Posting…"
            pending={isPending}
            onSubmit={submit}
            onCancel={() => {
              setOpen(false);
              setError(null);
              onDone?.();
            }}
          />
        ) : (
          // Looks like the box; the editor (and its code) loads on the first click or focus.
          <EditorPlaceholder label={placeholder} onOpen={() => setOpen(true)} />
        )}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      </div>
    </div>
  );
}

function EditorPlaceholder({ label, onOpen }: { label: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      onFocus={onOpen}
      className="flex h-12 w-full items-center rounded-control bg-surface-2 px-4 text-left text-base text-fg-subtle transition-colors hover:bg-surface-3"
    >
      {label}
    </button>
  );
}
