"use client";

import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CharCount } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Avatar } from "@/components/ui/avatar";
import { createCommentAction } from "@/actions/comments";
import type { CommentData } from "@/lib/comments";
import { toast } from "@/components/ui/toast";
import { COMMENT_LIMITS } from "@aresocial/shared/validations/post";
import { cn } from "@/lib/utils";

/**
 * Comment / reply box. Guests see a tappable placeholder that calls
 * `onGuestAction` instead. Replies show Cancel and close on success.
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
  const [body, setBody] = useState("");
  const [focused, setFocused] = useState(!!autoFocus);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isReply = !!parentCommentId;
  const max = COMMENT_LIMITS.bodyMax;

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

  function submit() {
    const text = body.trim();
    if (!text) return;
    setError(null);
    startTransition(async () => {
      const result = await createCommentAction(postId, text, parentCommentId);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.comment) onSent?.(result.comment);
      setBody("");
      setFocused(false);
      toast.success(isReply ? "Reply posted" : "Comment posted");
      onDone?.();
    });
  }

  const expanded = focused || body.length > 0 || isReply;

  return (
    <form
      className={cn("flex gap-3", className)}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!isReply && <Avatar name={viewerHandle} size="sm" className="mt-1 hidden sm:flex" />}
      <div className="min-w-0 flex-1 space-y-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            if (e.key === "Escape" && isReply) onDone?.();
          }}
          placeholder={isReply ? "Write a reply…" : "Add a comment…"}
          aria-label={isReply ? "Reply" : "Comment"}
          disabled={isPending}
          autoFocus={autoFocus}
          maxLength={max}
          className={cn("transition-[min-height] duration-200", expanded ? "min-h-24" : "min-h-12")}
        />
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
        {expanded && (
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-fg-subtle sm:inline">Markdown supported</span>
            {body.length > max * 0.8 && <CharCount count={body.length} max={max} />}
            <div className="ml-auto flex gap-2">
              {(isReply || body.length > 0) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  onClick={() => {
                    setBody("");
                    setFocused(false);
                    setError(null);
                    onDone?.();
                  }}
                >
                  Cancel
                </Button>
              )}
              <Button type="submit" size="sm" disabled={isPending || !body.trim()}>
                {isPending ? "Posting…" : isReply ? "Reply" : "Comment"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
