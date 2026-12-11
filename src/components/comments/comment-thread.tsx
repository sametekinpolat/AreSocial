"use client";

import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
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
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { RelativeTime } from "@/components/ui/relative-time";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MarkdownContent } from "@/components/markdown-content";
import { VoteControl, useOptimisticVote } from "@/components/post/vote-control";
import { CommentComposer } from "@/components/comments/comment-composer";
import { useConfirm } from "@/hooks/use-confirm";
import { useShare } from "@/hooks/use-share";
import { toast } from "@/components/ui/toast";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  deleteCommentAction,
  editCommentAction,
  reportCommentAction,
  saveCommentAction,
  voteCommentAction,
} from "@/actions/comments";
import type { CommentNode } from "@/lib/comments";
import { COMMENT_LIMITS } from "@/lib/validations/post";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Reply levels that indent; deeper replies stay in their parent's column. */
const MAX_INDENT = { phone: 2, wide: 6 } as const;

type ThreadContext = {
  postId: string;
  postPath: string;
  postAuthorId: string;
  viewerId: string | null;
  viewerHandle: string | null;
  onGuestAction: () => void;
};

const Ctx = createContext<(ThreadContext & { maxIndent: number }) | null>(null);

function useThread() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Comment components must be inside <CommentThread>");
  return ctx;
}

/** Whole comment tree for a post. */
export function CommentThread({ comments, ...ctx }: ThreadContext & { comments: CommentNode[] }) {
  const wide = useMediaQuery("(min-width: 640px)");
  return (
    <Ctx.Provider value={{ ...ctx, maxIndent: wide ? MAX_INDENT.wide : MAX_INDENT.phone }}>
      <ol className="space-y-1">
        {comments.map((node) => (
          <CommentItem key={node.id} node={node} depth={0} />
        ))}
      </ol>
    </Ctx.Provider>
  );
}

function CommentItem({ node, depth, replyingTo }: { node: CommentNode; depth: number; replyingTo?: string }) {
  const { viewerId, postAuthorId, maxIndent } = useThread();
  const [collapsed, setCollapsed] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const hasReplies = node.replies.length > 0;
  const flatten = depth >= maxIndent;
  const isReply = depth > 0;
  const childDepth = flatten ? depth : depth + 1;
  const replies = node.replies.map((r) => (
    <CommentItem key={r.id} node={r} depth={childDepth} replyingTo={flatten ? node.authorHandle : undefined} />
  ));

  const hidden = node.isHidden && !revealed;
  const gone = node.isDeleted || node.isUnavailable;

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
            <Link href={`/u/${node.authorHandle}`} aria-label={`u/${node.authorHandle}`}>
              <Avatar name={node.authorHandle} size={isReply ? "xs" : "sm"} />
            </Link>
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
                <Link
                  href={`/u/${node.authorHandle}`}
                  title={`${formatCount(node.authorKarma)} karma`}
                  className="font-bold hover:text-tint-text"
                >
                  u/{node.authorHandle}
                </Link>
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
            {replyingTo && <span className="text-xs text-fg-subtle">· replying to u/{replyingTo}</span>}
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
                {node.descendantCount} {node.descendantCount === 1 ? "reply" : "replies"}
              </button>
            )}
          </div>

          {!collapsed && !hidden && !gone && <CommentBody node={node} onCollapse={hasReplies && !flatten ? () => setCollapsed(true) : undefined} />}

          {!collapsed && hasReplies && !flatten && <ol>{replies}</ol>}
        </div>
      </div>
      {!collapsed && hasReplies && flatten && <ol>{replies}</ol>}
    </li>
  );
}

/** Body, actions and inline edit / report / reply forms for a live comment. */
function CommentBody({ node, onCollapse }: { node: CommentNode; onCollapse?: () => void }) {
  const { postId, postPath, viewerId, viewerHandle, onGuestAction } = useThread();
  const isOwn = viewerId === node.authorId;
  const [mode, setMode] = useState<"idle" | "reply" | "edit" | "report">("idle");
  const [body, setBody] = useState(node.body ?? "");
  const [draft, setDraft] = useState(body);
  const [reason, setReason] = useState("");
  const [isSaved, setIsSaved] = useState(node.isSaved);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { confirm, isArmed } = useConfirm();
  const { share, copied } = useShare();

  const { score, myVote, vote, isPending: isVoting } = useOptimisticVote({
    upvotes: node.upvotes,
    downvotes: node.downvotes,
    myVote: node.myVote,
    send: (value) => voteCommentAction(node.id, value),
  });

  /** Runs `fn` for members, prompts guests. */
  const asMember = (fn: () => void) => () => (viewerId ? fn() : onGuestAction());

  function run(action: () => Promise<{ error?: string; success?: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else after?.();
    });
  }

  const toggleSave = asMember(() => {
    const prev = isSaved;
    setIsSaved(!prev);
    startTransition(async () => {
      const result = await saveCommentAction(node.id);
      if (result.error) {
        setIsSaved(prev);
        toast.error(result.error);
      } else {
        toast.success(prev ? "Removed from saved" : "Comment saved");
      }
    });
  });

  return (
    // Container: narrow (deeply nested) comments compact their action row.
    <div className="@container">
      {mode === "edit" ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            run(
              () => editCommentAction(node.id, text),
              () => {
                setBody(text);
                setMode("idle");
              }
            );
          }}
        >
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoFocus
            aria-label="Edit comment"
            disabled={isPending}
            maxLength={COMMENT_LIMITS.bodyMax}
            className="min-h-24"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={isPending} onClick={() => setMode("idle")}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending || !draft.trim()}>
              {isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      ) : (
        <MarkdownContent content={body} className="mt-0.5 text-[15px] text-fg" />
      )}

      {mode === "report" && (
        <form
          className="mt-3 space-y-3 rounded-card border border-line bg-surface-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => reportCommentAction(node.id, reason),
              () => {
                setMode("idle");
                setReason("");
                toast.success("Report sent", { description: "Thanks — the moderators will take a look." });
              }
            );
          }}
        >
          <Field
            id={`report-${node.id}`}
            label="What's wrong with this comment?"
            optional
            count={reason.length}
            max={COMMENT_LIMITS.reportReasonMax}
          >
            <Textarea
              id={`report-${node.id}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={COMMENT_LIMITS.reportReasonMax}
              placeholder="Spam, harassment, breaks a rule…"
              className="min-h-20 bg-surface"
              autoFocus
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={isPending} onClick={() => setMode("idle")}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" disabled={isPending}>
              {isPending ? "Sending…" : "Report"}
            </Button>
          </div>
        </form>
      )}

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
            onClick={toggleSave}
            aria-pressed={isSaved}
            aria-label={isSaved ? "Unsave comment" : "Save comment"}
            className={cn(isSaved && "text-tint-text")}
          >
            {isSaved ? <BookmarkCheck /> : <Bookmark />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="More comment actions">
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onSelect={() => share({ title: "Comment", path: `${postPath}#comment-${node.id}` })}>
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
                      setDraft(body);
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
                      run(() => deleteCommentAction(node.id), () => toast.success("Comment deleted"));
                    }}
                  >
                    <Trash2 /> {isArmed("delete") ? "Tap again to delete" : "Delete"}
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={asMember(() => setMode("report"))}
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
          autoFocus
          className="mb-2 mt-1"
        />
      )}
    </div>
  );
}
