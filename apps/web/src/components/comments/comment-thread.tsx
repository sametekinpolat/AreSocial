"use client";

import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Ellipsis,
  EyeOff,
  Flag,
  Link2,
  MessageCircle,
  Minus,
  PenLine,
  Pin,
  Plus,
  Trash2,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RichTextContent } from "@/components/rich-text/rich-text-content";
import { VoteControl, useOptimisticVote } from "@/components/post/vote-control";
import { DoubleTapText } from "@/components/post/double-tap-upvote";
import { CommentComposer, CommentEditor } from "@/components/comments/comment-composer";
import { useConfirm } from "@/hooks/use-confirm";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useSend } from "@/hooks/use-send";
import { useLinkedComment } from "@/hooks/use-linked-comment";
import { useOptimisticSave } from "@/hooks/use-optimistic-save";
import { useShare } from "@/hooks/use-share";
import { toast } from "@/components/ui/toast";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  deleteCommentAction,
  editCommentAction,
  voteCommentAction,
} from "@/actions/comments";
import { setCommentSavedAction } from "@/actions/saved";
import { callAction } from "@/lib/call-action";
import { isFocusAt } from "@/lib/focus";
import type { CommentData, CommentNode } from "@/lib/comments";
import type { Dated } from "@/lib/dated";
import { draftPlace, dropDraft, draftSent, keepDraft, keptDraft } from "@/lib/unsent-drafts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { commentDoc } from "@aresocial/shared/rich-text/comment";
import { ReportSheet } from "@/components/reports/report-sheet";
import { formatCount, handleLabel } from "@/lib/format";
import { UserBadge } from "@/components/ui/user-badge";
import { UserLink } from "@/components/user/user-link";
import { cn } from "@/lib/utils";

/** Reply levels that indent; deeper replies stay in their parent's column. */
const MAX_INDENT = { phone: 2, wide: 6 } as const;

type ThreadContext = {
  postId: string;
  /** The link to a comment, for "Copy link". */
  commentHref: (id: string) => string;
  /** The comment a link asked for (#419): highlighted, scrolled to and focused. */
  linkedId?: string;
  postAuthorId: string;
  viewerId: string | null;
  viewerHandle: string | null;
  onGuestAction: () => void;
  /** A comment or reply the viewer just wrote (#205). */
  onSent?: (comment: CommentData) => void;
  /** A comment the viewer just deleted. */
  onDeleted?: (id: string) => void;
  /** Loads more replies to a comment: "Show N more replies" (#205). */
  onMoreReplies?: (id: string) => Promise<void>;
  /** The comment whose replies are loading. */
  loadingReplies?: string | null;
};

const Ctx = createContext<(ThreadContext & { maxIndent: number; linked: RefObject<HTMLDivElement | null> }) | null>(null);

function useThread() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Comment components must be inside <CommentThread>");
  return ctx;
}

/** Whole comment tree for a post. */
export function CommentThread({ comments, ...ctx }: ThreadContext & { comments: CommentNode[] }) {
  const wide = useMediaQuery("(min-width: 640px)");
  const linked = useLinkedComment(ctx.linkedId);
  return (
    <Ctx.Provider value={{ ...ctx, maxIndent: wide ? MAX_INDENT.wide : MAX_INDENT.phone, linked }}>
      <ol className="space-y-1">
        {comments.map((node) => (
          <CommentItem key={node.id} node={node} depth={0} />
        ))}
      </ol>
    </Ctx.Provider>
  );
}

function CommentItem({ node, depth, replyingTo }: { node: CommentNode; depth: number; replyingTo?: string }) {
  const { viewerId, postAuthorId, maxIndent, linkedId, linked } = useThread();
  const [collapsed, setCollapsed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const hasReplies = node.replies.length > 0;
  const more = node.moreReplies > 0 && <MoreReplies node={node} />;
  const shownReplies = Math.max(node.descendantCount, node.replyCount);
  const flatten = depth >= maxIndent;
  const isReply = depth > 0;
  const childDepth = flatten ? depth : depth + 1;
  const replies = node.replies.map((r) => (
    <CommentItem key={r.id} node={r} depth={childDepth} replyingTo={flatten ? handleLabel(node.authorHandle, node.authorUsername) : undefined} />
  ));

  const hidden = node.isHidden && !revealed;
  const gone = node.isDeleted || node.isUnavailable;
  const linkedProps = node.id === linkedId && { ref: linked, tabIndex: -1, role: "group", "aria-label": "Linked comment" };

  return (
    <li id={`comment-${node.id}`} className="scroll-mt-24">
      <div className={cn("flex", isReply ? "gap-2" : "gap-2.5 sm:gap-3")}>
        {/* Avatar + thread line (tap the line to collapse) */}
        <div className={cn("flex shrink-0 flex-col items-center pt-3", isReply ? "w-6" : "w-8")}>
          {gone || hidden ? (
            <span
              className={cn(
                "flex items-center justify-center rounded-full bg-surface-2 text-fg-subtle",
                isReply ? "size-6 [&_svg]:size-3.5" : "size-8"
              )}
            >
              {hidden || node.isUnavailable ? <EyeOff className="size-4" /> : <Trash2 className="size-4" />}
            </span>
          ) : (
            <UserLink
              username={node.authorUsername}
              label={node.authorHandle}
              aria-label={handleLabel(node.authorHandle, node.authorUsername)}
            >
              <Avatar name={node.authorHandle} src={node.authorImage} size={isReply ? "xs" : "sm"} />
            </UserLink>
          )}
          {hasReplies && !collapsed && !flatten && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse thread"
              className="group mt-1.5 flex w-full flex-1 justify-center"
            >
              <span className="w-0.5 rounded-full bg-line transition-colors group-hover:bg-tint" />
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1 pt-3">
          {/* Tinted out to the column's edges, so the text keeps its place. */}
          <div
            {...linkedProps}
            className={cn("scroll-my-24", linkedProps && "-mx-2 rounded-control bg-tint-soft px-2 pb-1 outline-none")}
          >
            {/* Header */}
            <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-sm", isReply ? "min-h-6" : "min-h-8")}>
              {gone ? (
                <span className="font-semibold text-fg-subtle">
                  {node.isUnavailable
                    ? "Comment unavailable"
                    : node.removedByMod
                      ? "Removed by moderators"
                      : "Deleted comment"}
                </span>
              ) : hidden ? (
                <span className="font-semibold text-fg-subtle">Comment from someone you blocked</span>
              ) : (
                <>
                  <UserLink
                    username={node.authorUsername}
                    label={node.authorHandle}
                    title={`${formatCount(node.authorKarma)} karma`}
                    className="font-bold hover:text-tint-text"
                  />
                  {node.authorBadge && <UserBadge badge={node.authorBadge} />}
                  {node.authorId === postAuthorId && <Chip tone="tint">OP</Chip>}
                  {node.authorId === viewerId && node.authorId !== postAuthorId && <Chip>You</Chip>}
                  {node.isPinned && (
                    <Chip tone="tint">
                      <Pin /> Pinned
                    </Chip>
                  )}
                </>
              )}
              <span className="text-xs text-fg-subtle">
                <RelativeTime date={node.createdAt} suffix />
              </span>
              {replyingTo && <span className="text-xs text-fg-subtle">· replying to {replyingTo}</span>}
              {hidden && (
                <Button type="button" variant="ghost" size="xs" onClick={() => setRevealed(true)}>
                  Show
                </Button>
              )}
              {collapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(false)}
                  className="ml-auto flex items-center gap-1 rounded-chip bg-tint-soft px-2.5 py-1 text-xs font-semibold text-tint-text"
                >
                  <Plus className="size-3.5" />
                  {shownReplies} {shownReplies === 1 ? "reply" : "replies"}
                </button>
              )}
            </div>

            {!collapsed && !hidden && !gone && <CommentBody node={node} onCollapse={hasReplies && !flatten ? () => setCollapsed(true) : undefined} />}
          </div>

          {!collapsed && hasReplies && !flatten && <ol>{replies}</ol>}
          {!collapsed && !flatten && more}
        </div>
      </div>
      {!collapsed && hasReplies && flatten && <ol>{replies}</ol>}
      {!collapsed && flatten && more}
    </li>
  );
}

/** "Show N more replies": loads the replies not sent with the page (#205). */
function MoreReplies({ node }: { node: CommentNode }) {
  const { onMoreReplies, loadingReplies } = useThread();
  if (!onMoreReplies) return null;
  const loading = loadingReplies === node.id;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={loading}
      onClick={() => void onMoreReplies(node.id)}
      className="mt-1 text-tint-text"
    >
      <Plus />
      {loading ? "Loading…" : `Show ${node.moreReplies} more ${node.moreReplies === 1 ? "reply" : "replies"}`}
    </Button>
  );
}

/** Body, actions and inline edit / report / reply forms for a live comment. */
function CommentBody({ node, onCollapse }: { node: CommentNode; onCollapse?: () => void }) {
  const { postId, commentHref, viewerId, viewerHandle, onGuestAction, onSent, onDeleted } = useThread();
  const isOwn = viewerId === node.authorId;
  // The server dates every comment (`DatedCommentsPage`); the shared tree's type doesn't say so.
  const { asOf = 0 } = node as Partial<Dated>;
  const [mode, setMode] = useState<"idle" | "reply" | "edit">("idle");
  const [isReporting, setIsReporting] = useState(false);
  // Older comments are Markdown; they open converted in the editor (#156).
  const [doc, setDoc] = useState(() => commentDoc(node));
  const [shown, setShown] = useState(node);
  // The list has a newer text, such as a first try saved again with changes (#369).
  if (shown.content !== node.content || shown.body !== node.body) {
    setShown(node);
    setDoc(commentDoc(node));
  }
  const [error, setError] = useState<string | null>(null);
  const [isPending, send] = useSend();
  // An unsaved edit is kept while the tab is open, like an unsent reply (#368).
  const editPlace = draftPlace.commentEdit(node.id);
  const mounted = useMountedRef();
  const replyRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  // Set while an edit closes, for when the comment's buttons are there again (#424).
  const returnFocus = useRef<FocusOptions | null>(null);
  useEffect(() => {
    if (mode === "edit" || !returnFocus.current) return;
    moreRef.current?.focus(returnFocus.current);
    returnFocus.current = null;
  }, [mode]);
  const { confirm, isArmed } = useConfirm();
  const { share, copied } = useShare();

  const { score, myVote, vote, isPending: isVoting } = useOptimisticVote({
    id: node.id,
    asOf,
    upvotes: node.upvotes,
    downvotes: node.downvotes,
    myVote: node.myVote,
    send: (value) => voteCommentAction(node.id, value),
  });

  /** Runs `fn` for members, prompts guests. */
  const asMember = (fn: () => void) => () => (viewerId ? fn() : onGuestAction());

  function run(action: () => Promise<{ error?: string; success?: string }>, after?: () => void) {
    setError(null);
    send(async () => {
      const result = await callAction(action);
      if (!result.error) return after?.();
      setError(result.error);
      // Nothing on the page shows it any more. Deleting is all that runs here.
      if (!mounted.current) toast.error(`Your comment wasn't deleted. ${result.error}`);
    });
  }

  function saveEdit(content: RichTextDoc) {
    setError(null);
    send(async () => {
      const result = await callAction(() => editCommentAction(node.id, content));
      if (result.error) {
        setError(result.error);
        // Nothing on the page shows it any more. The edit is kept.
        if (!mounted.current) toast.error(`Your edit wasn't saved. ${result.error}`);
        return;
      }
      draftSent(viewerId, editPlace, JSON.stringify(content));
      setDoc(content);
      // Without scrolling: the reader may be reading on already.
      if (isFocusAt(editRef.current)) returnFocus.current = { preventScroll: true };
      setMode("idle");
    });
  }

  const {
    saved: isSaved,
    toggle: toggleSave,
    isPending: isSaving,
  } = useOptimisticSave({
    id: node.id,
    asOf,
    isSaved: node.isSaved,
    send: (saved) => setCommentSavedAction(node.id, saved),
    onChange: (saved) => toast.success(saved ? "Comment saved" : "Removed from saved"),
  });

  return (
    // Container: narrow (deeply nested) comments compact their action row.
    <div className="@container">
      {mode === "edit" ? (
        <div ref={editRef} className="mt-2">
          <CommentEditor
            kind="edit"
            initial={doc}
            kept={keptDraft<RichTextDoc>(viewerId, editPlace)}
            onKeep={(content) => {
              if (content) keepDraft(viewerId, editPlace, content, JSON.stringify(content));
              else dropDraft(viewerId, editPlace);
            }}
            placeholder="Edit your comment…"
            label="Edit comment"
            submitLabel="Save"
            pendingLabel="Saving…"
            pending={isPending}
            onSubmit={saveEdit}
            onCancel={() => {
              dropDraft(viewerId, editPlace);
              setError(null);
              if (isFocusAt(editRef.current)) returnFocus.current = {};
              setMode("idle");
            }}
            focusAfterDiscard={() => moreRef.current?.focus()}
          />
        </div>
      ) : (
        // Double-tap with a finger to upvote (#109); a mouse double-click still selects.
        <DoubleTapText onUpvote={() => (!viewerId ? onGuestAction() : myVote !== 1 && vote(1))}>
          <RichTextContent doc={doc} className="mt-0.5 text-[15px] text-fg" />
        </DoubleTapText>
      )}

      <ReportSheet
        open={isReporting}
        onOpenChange={setIsReporting}
        target={{ kind: "comment", commentId: node.id }}
        subject="this comment"
      />

      {error && <InlineAlert tone="danger" className="mt-2">{error}</InlineAlert>}

      {mode !== "edit" && (
        <div className="-ml-1.5 mt-1 flex flex-wrap items-center gap-x-1">
          <VoteControl
            size="sm"
            score={score}
            myVote={myVote}
            onVote={(v) => (viewerId ? vote(v) : onGuestAction())}
            disabled={isVoting}
            className="bg-transparent"
          />
          <Button
            ref={replyRef}
            type="button"
            variant="ghost"
            size="sm"
            onClick={asMember(() => setMode(mode === "reply" ? "idle" : "reply"))}
            aria-expanded={mode === "reply"}
          >
            <MessageCircle /> <span className="@max-[16rem]:sr-only">Reply</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={asMember(toggleSave)}
            disabled={isSaving}
            aria-pressed={isSaved}
            aria-label={isSaved ? "Unsave comment" : "Save comment"}
            className={cn(isSaved && "text-tint-text")}
          >
            {isSaved ? <BookmarkCheck /> : <Bookmark />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={moreRef} type="button" variant="ghost" size="icon-sm" aria-label="More comment actions">
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => share({ title: "Comment", path: commentHref(node.id) })}>
                <Link2 /> {copied ? "Link copied" : "Copy link"}
              </DropdownMenuItem>
              {onCollapse && (
                <DropdownMenuItem onSelect={onCollapse}>
                  <Minus /> Collapse thread
                </DropdownMenuItem>
              )}
              {isOwn ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      setError(null);
                      setMode("edit");
                    }}
                  >
                    <PenLine /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isPending}
                    onSelect={(e) => {
                      if (!confirm("delete")) {
                        e.preventDefault();
                        return;
                      }
                      run(
                        () => deleteCommentAction(node.id),
                        () => {
                          onDeleted?.(node.id);
                          toast.success("Comment deleted");
                        }
                      );
                    }}
                  >
                    <Trash2 /> {isArmed("delete") ? "Tap again to delete" : "Delete"}
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={asMember(() => setIsReporting(true))}
                >
                  <Flag /> Report
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {mode === "reply" && (
        <CommentComposer
          postId={postId}
          parentCommentId={node.id}
          viewerHandle={viewerHandle}
          onGuestAction={onGuestAction}
          onDone={() => setMode("idle")}
          onSent={onSent}
          autoFocus
          focusAfterClose={(options) => replyRef.current?.focus(options)}
          className="mb-2 mt-1"
        />
      )}
    </div>
  );
}
