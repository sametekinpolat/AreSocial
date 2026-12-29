"use client";

import { useEffect, useRef, useState } from "react";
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
import { draftPlace, draftSent, dropDraft, keepDraft, keptDraft, onDraftSent } from "@/lib/unsent-drafts";
import { lazyComponent, useLazyComponent } from "@/hooks/use-lazy-component";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useSend } from "@/hooks/use-send";
import { isFocusAt } from "@/lib/focus";
import { cn } from "@/lib/utils";

const editor = lazyComponent<CommentEditorProps>("The comment editor", () => import("@/components/comments/comment-editor").then((m) => m.default));

/** The editor's code loads only when someone starts writing (#156). When it can't load, only the editor's place shows that (#460). */
export function CommentEditor(props: CommentEditorProps) {
  const { Component: Editor, failed } = useLazyComponent(editor);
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

/** An unsent comment, kept while the tab is open (#368). */
type KeptComment = {
  content: RichTextDoc;
  /** Kept with the text, so trying again later still never posts twice (#369). */
  clientKey: string;
  saved: CommentData | null;
};

/**
 * Comment / reply box (#156): a compact rich-text editor. Guests see a
 * tappable placeholder that calls `onGuestAction` instead. Replies show
 * Cancel and close on success.
 *
 * Trying again after a lost answer never posts twice (#369). If the text was
 * changed since a try that had in fact worked, the box goes on editing that
 * comment.
 *
 * What is written is kept until it's sent or discarded (#368): it's here
 * again when the box, or the page, opens again.
 */
export function CommentComposer({
  postId,
  parentCommentId,
  viewerHandle,
  onGuestAction,
  onDone,
  onSent,
  autoFocus,
  focusAfterClose,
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
  /** Where the focus goes after a reply is posted or cancelled. */
  focusAfterClose?: (options?: FocusOptions) => void;
  className?: string;
}) {
  const session = useSession().data;
  const userId = session?.user?.id ?? null;
  const place = draftPlace.comment(postId, parentCommentId);
  const [kept, setKept] = useState(() => keptDraft<KeptComment>(userId, place));
  const [open, setOpen] = useState(!!autoFocus || kept !== null);
  // A kept comment shows as soon as the page opens, without taking the focus.
  const [focusOnOpen, setFocusOnOpen] = useState(!!autoFocus || kept === null);
  const placeholderRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Set while the box closes, for when the placeholder is there again.
  const returnFocus = useRef<FocusOptions | null>(null);
  // Remounts the editor empty after a comment is sent.
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // One per comment, kept until it's posted or discarded.
  const [clientKey, setClientKey] = useState(() => kept?.clientKey ?? newClientKey());
  const [saved, setSaved] = useState<CommentData | null>(kept?.saved ?? null);
  const [isPending, send] = useSend();
  const isReply = !!parentCommentId;
  // The viewer's own photo (#265), from the session like the top bar, so a
  // new photo shows here as soon as the header does.
  const viewerImage = session?.user?.image;

  const mounted = useMountedRef();
  // Sent by a copy of this box that was left while it was sending.
  const latest = useRef({ isPending, close });
  useEffect(() => {
    latest.current = { isPending, close };
  });
  useEffect(() => {
    if (open || !returnFocus.current) return;
    placeholderRef.current?.focus(returnFocus.current);
    returnFocus.current = null;
  }, [open]);
  useEffect(
    () =>
      onDraftSent(userId, place, () => {
        if (!latest.current.isPending && !keptDraft(userId, place)) latest.current.close();
      }),
    [userId, place]
  );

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

  /** Returns the focus from the box, unless the reader has moved on (#424). */
  function takeFocusBack(options: FocusOptions = {}) {
    if (!isFocusAt(boxRef.current)) return;
    if (focusAfterClose) focusAfterClose(options);
    else returnFocus.current = options;
  }

  /** Forgets the text. */
  function close() {
    dropDraft(userId, place);
    setKept(null);
    setFocusOnOpen(true);
    setError(null);
    setRound((r) => r + 1);
    setClientKey(newClientKey());
    setSaved(null);
    setOpen(false);
    onDone?.();
  }

  function submit(content: RichTextDoc) {
    setError(null);
    const fail = (message: string) => {
      setError(message);
      // Nothing on the page shows it any more. The text is kept.
      if (!mounted.current) toast.error(`Your ${isReply ? "reply" : "comment"} wasn't sent. ${message}`);
    };
    send(async () => {
      if (saved) {
        const edited = await callAction(() => editCommentAction(saved.id, content));
        if (edited.error) return fail(edited.error);
        onSent?.({ ...saved, content, body: toPlainText(content) });
      } else {
        const result = await callAction(() => createCommentAction(postId, content, parentCommentId, clientKey));
        if (result.error) return fail(result.error);
        const comment = "comment" in result ? result.comment : undefined;
        if (comment && "draftChanged" in result && result.draftChanged) {
          setSaved(comment);
          keepDraft(userId, place, { content, clientKey, saved: comment } satisfies KeptComment, JSON.stringify(content));
          if (!mounted.current) toast.info(ALREADY_POSTED_MESSAGE);
          return;
        }
        if (comment) onSent?.(comment);
      }
      toast.success(isReply ? "Reply posted" : "Comment posted");
      if (mounted.current) {
        // Without scrolling: the reader may be reading on already.
        takeFocusBack({ preventScroll: true });
        close();
      }
      draftSent(userId, place, JSON.stringify(content));
    });
  }

  const placeholder = isReply ? "Write a reply…" : "Add a comment…";

  return (
    <div className={cn("flex gap-3", className)}>
      {!isReply && <Avatar name={viewerHandle} src={viewerImage} size="sm" className="mt-1 hidden sm:flex" />}
      <div ref={boxRef} className="min-w-0 flex-1 space-y-2">
        {open || isReply ? (
          <CommentEditor
            key={round}
            kind={saved ? "edit" : isReply ? "reply" : "comment"}
            kept={kept?.content}
            onKeep={(content) => {
              if (content) keepDraft(userId, place, { content, clientKey, saved } satisfies KeptComment, JSON.stringify(content));
              else dropDraft(userId, place);
            }}
            autoFocus={focusOnOpen}
            placeholder={placeholder}
            label={isReply ? "Reply" : "Comment"}
            submitLabel={saved ? "Save" : isReply ? "Reply" : "Comment"}
            pendingLabel={saved ? "Saving…" : "Posting…"}
            pending={isPending}
            onSubmit={submit}
            onCancel={() => {
              // The first try stays as it was posted.
              if (saved) onSent?.(saved);
              takeFocusBack();
              close();
            }}
            focusAfterDiscard={focusAfterClose ?? (() => placeholderRef.current?.focus())}
          />
        ) : (
          <EditorPlaceholder ref={placeholderRef} label={placeholder} onOpen={() => setOpen(true)} />
        )}
        {saved && <InlineAlert>{ALREADY_POSTED_MESSAGE}</InlineAlert>}
        {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      </div>
    </div>
  );
}

/** Looks like the box. Opens like any button, so Tab goes past it (#424); the editor's code loads as someone gets to it. */
function EditorPlaceholder({ ref, label, onOpen }: { ref: React.Ref<HTMLButtonElement>; label: string; onOpen: () => void }) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      onPointerEnter={editor.preload}
      onFocus={editor.preload}
      className="flex h-12 w-full items-center rounded-control bg-surface-2 px-4 text-left text-base text-fg-subtle transition-colors hover:bg-surface-3"
    >
      {label}
    </button>
  );
}
