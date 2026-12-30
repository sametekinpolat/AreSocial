import { memo, useMemo, useState, type ComponentRef, type RefObject } from "react";
import { Alert, Pressable, Share, View } from "react-native";
import { Bookmark, BookmarkCheck, EyeOff, Minus, MoreHorizontal, PenLine, Pin, Plus, Reply, Share2, Trash2 } from "lucide-react-native";
import type { CommentData } from "@aresocial/shared/comments";
import { handleLabel } from "@aresocial/shared/format";
import { commentDoc } from "@aresocial/shared/rich-text/comment";
import { VoteControl } from "@/components/post/vote-control";
import { DoubleTapUpvote } from "@/components/post/double-tap-upvote";
import { useModMenu } from "@/components/moderation/mod-menu";
import { SafetyMenuItems } from "@/components/safety/safety-menu-items";
import { RichText } from "@/components/rich-text/rich-text";
import { UserName } from "@/components/user/user-name";
import { Avatar, Button, Chip, MenuItem, RelativeTime, Sheet, Text } from "@/components/ui";
import { useBlockActions } from "@/hooks/use-blocks";
import { useDeleteComment, useSaveComment, useSignedIn, useVoteComment } from "@/hooks/use-comments";
import { sameFields, sameRow, type CommentRow } from "@/lib/comment-rows";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";

/** The same for every comment: a change redraws them all (#492), so what differs per comment is a prop of its own. */
export type CommentThreadContext = {
  postId: string;
  /** For moderator actions (#270). */
  communityName: string;
  postAuthorId: string;
  viewerId: string | null;
  /** Link to a comment on the website, for Share. */
  commentUrl: (id: string) => string;
  /** Goes on the linked comment (#419), for the screen reader's focus. */
  linkedMark: RefObject<ComponentRef<typeof View> | null>;
  onToggleCollapse: (id: string) => void;
  onReply: (comment: CommentData) => void;
  onEdit: (comment: CommentData) => void;
  /** Loads more replies to a comment (#205). */
  onMoreReplies: (id: string) => void;
};

type CommentItemProps = {
  row: CommentRow;
  ctx: CommentThreadContext;
  collapsed: boolean;
  /** The comment a link asked for (#419): highlighted. */
  linked: boolean;
  /** For a "more" row: its replies are loading. */
  loading: boolean;
  /** The time as shown ("5m"). Only here so the comment redraws when it changes. */
  age: string;
};

/**
 * One comment in the thread (#178), like the web's CommentItem: thread lines
 * for the replies it sits in (tap one to collapse that thread), avatar,
 * header, Markdown body and actions. Deleted, removed, unavailable and
 * blocked comments get the web's wording. Redraws only when something it
 * shows has changed (#492).
 */
export const CommentItem = memo(
  function CommentItem({ row, ctx, collapsed, linked, loading }: CommentItemProps) {
    return row.more ? <MoreReplies row={row} ctx={ctx} loading={loading} /> : <Comment row={row} ctx={ctx} collapsed={collapsed} linked={linked} />;
  },
  (a, b) => sameFields(a, b, ["row"]) && sameRow(a.row, b.row)
);

/** "Show N more replies" under a comment's loaded replies (#205), indented like them. */
function MoreReplies({ row, ctx, loading }: Pick<CommentItemProps, "row" | "ctx" | "loading">) {
  const { node, lines } = row;
  const { colors } = useTheme();
  const n = node.moreReplies;
  return (
    <View className="flex-row px-3">
      {lines.map((id) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel="Collapse thread"
          onPress={() => ctx.onToggleCollapse(id)}
          hitSlop={{ left: 4, right: 4 }}
          className="w-6 items-center"
        >
          <View className="w-0.5 flex-1 rounded-full bg-line" />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: loading, busy: loading }}
        disabled={loading}
        onPress={() => ctx.onMoreReplies(node.id)}
        className="flex-row items-center gap-1.5 rounded-control px-2 py-3 active:bg-surface-2"
      >
        <Plus size={16} color={colors["tint-text"]} />
        <Text className="font-body-bold text-sm text-tint-text">
          {loading ? "Loading…" : `Show ${n} more ${n === 1 ? "reply" : "replies"}`}
        </Text>
      </Pressable>
    </View>
  );
}

function Comment({ row, ctx, collapsed, linked }: Pick<CommentItemProps, "row" | "ctx" | "collapsed" | "linked">) {
  const { node, depth, lines, replyingTo, collapsible } = row;
  const { colors } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const hidden = node.isHidden && !revealed;
  const gone = node.isDeleted || node.isUnavailable;
  const isReply = depth > 0;
  const { linkedMark } = ctx;
  const replies = Math.max(node.descendantCount, node.replyCount);
  const goneLabel = node.isUnavailable ? "Comment unavailable" : node.removedByMod ? "Removed by moderators" : "Deleted comment";

  return (
    <View className="flex-row px-3">
      {lines.map((id) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel="Collapse thread"
          onPress={() => ctx.onToggleCollapse(id)}
          hitSlop={{ left: 4, right: 4 }}
          className="w-6 items-center"
        >
          <View className="w-0.5 flex-1 rounded-full bg-line" />
        </Pressable>
      ))}
      <View className={cx("flex-1 flex-row pt-3", isReply ? "gap-2" : "gap-2.5")}>
        <View className={cx("items-center", isReply ? "w-6" : "w-8")}>
          {gone || hidden ? (
            <View className={cx("items-center justify-center rounded-full bg-surface-2", isReply ? "size-6" : "size-8")}>
              {hidden || node.isUnavailable ? (
                <EyeOff size={isReply ? 14 : 16} color={colors["fg-subtle"]} />
              ) : (
                <Trash2 size={isReply ? 14 : 16} color={colors["fg-subtle"]} />
              )}
            </View>
          ) : (
            <Avatar name={node.authorHandle} uri={node.authorImage} size={isReply ? "xs" : "sm"} />
          )}
          {collapsible && !collapsed && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Collapse thread"
              onPress={() => ctx.onToggleCollapse(node.id)}
              className="mt-1.5 w-full flex-1 items-center"
            >
              <View className="w-0.5 flex-1 rounded-full bg-line" />
            </Pressable>
          )}
        </View>

        {/* Tinted out to the column's edges, so the text keeps its place. */}
        <View className={cx("min-w-0 flex-1 pb-1.5", linked && "-mx-2 rounded-control bg-tint-soft px-2")}>
          {linked && <View ref={linkedMark} accessible accessibilityLabel="Linked comment" className="absolute left-0 top-0 size-px" />}
          <View className={cx("flex-row flex-wrap items-center gap-x-2 gap-y-1", isReply ? "min-h-6" : "min-h-8")}>
            {gone ? (
              <Text className="font-body-semibold text-sm text-fg-subtle">{goneLabel}</Text>
            ) : hidden ? (
              <Text className="font-body-semibold text-sm text-fg-subtle">Comment from someone you blocked</Text>
            ) : (
              <>
                <UserName username={node.authorUsername} label={node.authorHandle} badge={node.authorBadge} className="font-body-bold text-sm text-fg" />
                {node.authorId === ctx.postAuthorId && <Chip label="OP" tone="tint" />}
                {node.authorId === ctx.viewerId && node.authorId !== ctx.postAuthorId && <Chip label="You" />}
                {node.isPinned && <Chip label="Pinned" tone="tint" icon={Pin} />}
              </>
            )}
            <RelativeTime date={node.createdAt} className="text-xs text-fg-subtle" />
            {replyingTo && <Text className="text-xs text-fg-subtle">· replying to {replyingTo}</Text>}
            {hidden && (
              <Button size="sm" variant="ghost" onPress={() => setRevealed(true)} accessibilityHint="Shows the comment">
                Show
              </Button>
            )}
            {collapsed && (
              <Chip
                label={`${replies} ${replies === 1 ? "reply" : "replies"}`}
                tone="tint"
                icon={Plus}
                onPress={() => ctx.onToggleCollapse(node.id)}
                accessibilityRole="button"
                accessibilityHint="Shows the replies"
                // Little room below: the next comment starts there.
                hitSlop={{ top: 11, bottom: 6, left: 8, right: 8 }}
                className="ml-auto"
              />
            )}
          </View>
          {!collapsed && !hidden && !gone && <CommentBody comment={node} collapsible={collapsible} ctx={ctx} />}
        </View>
      </View>
    </View>
  );
}

/** Makes the row under a comment 44 high to the touch, up to its neighbours (#385). */
const ACTION_SLOP = { top: 6, bottom: 6, left: 2, right: 2 };

function CommentBody({ comment, collapsible, ctx }: { comment: CommentData; collapsible: boolean; ctx: CommentThreadContext }) {
  const { colors } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  // The comment's document, or the Markdown of comments from before the editor (#156).
  const doc = useMemo(() => commentDoc(comment), [comment]);
  const { vote, upvote, isPending: isVoting } = useVoteComment(ctx.postId, comment);
  const { toggle: toggleSave } = useSaveComment(ctx.postId, comment);
  const remove = useDeleteComment(ctx.postId);
  const { confirmBlock } = useBlockActions();
  const authorHandle = handleLabel(comment.authorHandle, comment.authorUsername);
  const signedIn = useSignedIn();
  const isOwn = !!ctx.viewerId && comment.authorId === ctx.viewerId;
  const commentUrl = ctx.commentUrl(comment.id);
  const mod = useModMenu({
    community: ctx.communityName,
    kind: "comment",
    id: comment.id,
    author: { id: comment.authorId, username: comment.authorUsername },
    menuOpen,
    closeMenu: () => setMenuOpen(false),
  });

  const confirmDelete = () =>
    Alert.alert("Delete comment?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(comment.id) },
    ]);
  const fromMenu = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <View className="gap-1.5">
      {/* Double-tap the text to upvote (#109); a single tap on it does nothing, so no wait. */}
      <DoubleTapUpvote onUpvote={upvote} testID={`comment-${comment.id}`}>
        <RichText doc={doc} />
      </DoubleTapUpvote>
      <View className="-ml-2 flex-row items-center gap-1">
        <VoteControl score={comment.upvotes - comment.downvotes} myVote={comment.myVote} onVote={vote} disabled={isVoting} size="sm" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reply to ${handleLabel(comment.authorHandle, comment.authorUsername)}`}
          onPress={signedIn(() => ctx.onReply(comment))}
          hitSlop={ACTION_SLOP}
          className="h-8 flex-row items-center gap-1.5 rounded-chip px-2.5 active:bg-surface-2"
        >
          <Reply size={16} color={colors["fg-muted"]} />
          <Text className="font-body-semibold text-sm text-fg-muted">Reply</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={comment.isSaved ? "Unsave comment" : "Save comment"}
          accessibilityState={{ selected: comment.isSaved }}
          onPress={toggleSave}
          hitSlop={ACTION_SLOP}
          className="size-8 items-center justify-center rounded-full active:bg-surface-2"
        >
          {comment.isSaved ? <BookmarkCheck size={17} color={colors["tint-text"]} /> : <Bookmark size={17} color={colors["fg-muted"]} />}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More actions"
          onPress={() => setMenuOpen(true)}
          hitSlop={ACTION_SLOP}
          className="size-8 items-center justify-center rounded-full active:bg-surface-2"
        >
          <MoreHorizontal size={18} color={colors["fg-muted"]} />
        </Pressable>
      </View>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Comment">
        <View className="gap-1">
          <MenuItem icon={Share2} label="Share" onPress={fromMenu(() => void Share.share({ message: commentUrl, url: commentUrl }))} />
          {collapsible && <MenuItem icon={Minus} label="Collapse thread" onPress={fromMenu(() => ctx.onToggleCollapse(comment.id))} />}
          {isOwn && <MenuItem icon={PenLine} label="Edit" onPress={fromMenu(() => ctx.onEdit(comment))} />}
          {isOwn && <MenuItem icon={Trash2} label="Delete" danger onPress={fromMenu(confirmDelete)} />}
          {!isOwn && !!ctx.viewerId && (
            <SafetyMenuItems
              kind="comment"
              id={comment.id}
              author={{ id: comment.authorId, handle: authorHandle }}
              close={() => setMenuOpen(false)}
              onBlock={() => confirmBlock(comment.authorId, authorHandle)}
            />
          )}
          {mod.rows}
        </View>
      </Sheet>
      {mod.sheets}
    </View>
  );
}
