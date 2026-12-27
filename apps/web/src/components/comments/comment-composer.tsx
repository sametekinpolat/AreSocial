"use client";

import { useEffect, useState, useTransition, type ComponentType } from "react";
import { useSession } from "next-auth/react";
import { MessageCircle } from "lucide-react";
import type { CommentEditorProps } from "@/components/comments/comment-editor";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Avatar } from "@/components/ui/avatar";
import { createCommentAction, editCommentAction } from "@/actions/comments";
import { callAction } from "@/lib/call-action";
import { MISSING_SCRIPT_MESSAGE } from "@aresocial/shared/request-errors";
import type { CommentData } from "@/lib/comments";
import { toast } from "@/components/ui/toast";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { ALREADY_POSTED_MESSAGE, newClientKey } from "@aresocial/shared/client-key";
import { toPlainText } from "@aresocial/shared/rich-text/plain-text";
import { cn } from "@/lib/utils";

let LoadedEditor: ComponentType<CommentEditorProps> | null = null;

/**
 * The editor's code loads only when someone starts writing (#156). When it
 * can't load, only the editor's place shows that, and the next time it opens
 * it tries again (#460); `next/dynamic` would replace the page and remember
 * the failure.
 */
export function CommentEditor(props: CommentEditorProps) {
  const [Editor, setEditor] = useState(() => LoadedEditor);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (LoadedEditor) return;
    let alive = true;
    import("@/components/comments/comment-editor").then(
      (module) => {
        LoadedEditor = module.default;
        if (alive) setEditor(() => module.default);
      },
      (error) => {
        console.error("The comment editor didn't load", error);
        if (alive) setFailed(true);
      }
    );
    return () => {
      alive = false;
    };
  }, []);

  if (Editor) return <Editor {...props} />;
  if (!failed) return <div className="h-[9.5rem] rounded-control bg-surface-2" />;
  return (
    <div className="space-y-2">
      <InlineAlert tone="danger">{MISSING_SCRIPT_MESSAGE}</InlineAlert>
      {props.onCancel && (
        <Button type="button" variant="ghost" size="sm" onClick={props.onCancel}>
          Cancel
        </Button>
      )}
    </div>
  );
}

/**
 * Comment / reply box (#156): a compact rich-text editor. Guests see a
 * tappable placeholder that calls `onGuestAction` instead. Replies show
 * Cancel and close on success.
 *
 * Trying again after a lost answer never posts twice (#369). If the text was
 * changed since a try that had in fact worked, the box goes on editing that
 * comment.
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
  // One per comment, kept until it's posted or discarded.
  const [clientKey, setClientKey] = useState(newClientKey);
  const [saved, setSaved] = useState<CommentData | null>(null);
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

  function close() {
    setClientKey(newClientKey());
    setSaved(null);
    setOpen(false);
    onDone?.();
  }

  function submit(content: RichTextDoc) {
    setError(null);
    startTransition(async () => {
      if (saved) {
        const edited = await callAction(() => editCommentAction(saved.id, content));
        if (edited.error) return setError(edited.error);
        onSent?.({ ...saved, content, body: toPlainText(content) });
      } else {
        const result = await callAction(() => createCommentAction(postId, content, parentCommentId, clientKey));
        if (result.error) return setError(result.error);
        const comment = "comment" in result ? result.comment : undefined;
        if (comment && "draftChanged" in result && result.draftChanged) return setSaved(comment);
        if (comment) onSent?.(comment);
      }
      setRound((r) => r + 1);
      toast.success(isReply ? "Reply posted" : "Comment posted");
      close();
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
            submitLabel={saved ? "Save" : isReply ? "Reply" : "Comment"}
            pendingLabel={saved ? "Saving…" : "Posting…"}
            pending={isPending}
            onSubmit={submit}
            onCancel={() => {
              // The first try stays as it was posted.
              if (saved) onSent?.(saved);
              setError(null);
              close();
            }}
          />
        ) : (
          // Looks like the box; the editor (and its code) loads on the first click or focus.
          <EditorPlaceholder label={placeholder} onOpen={() => setOpen(true)} />
        )}
        {saved && <InlineAlert>{ALREADY_POSTED_MESSAGE}</InlineAlert>}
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
