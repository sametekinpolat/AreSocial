import { Alert, Share, View } from "react-native";
import { Minus, PenLine, Share2, Trash2 } from "lucide-react-native";
import { handleLabel } from "@aresocial/shared/format";
import type { CommentThreadContext } from "@/components/comments/comment-item";
import { useModMenu } from "@/components/moderation/mod-menu";
import { SafetyMenuItems } from "@/components/safety/safety-menu-items";
import { MenuItem, Sheet, useSheetFollowUp } from "@/components/ui";
import { useDeleteComment } from "@/hooks/use-comments";
import type { CommentRow } from "@/lib/comment-rows";

/**
 * A comment's options sheet. The post screen has one, for the comment whose ⋯
 * was tapped last (#492). It stays mounted after the menu closes: the
 * moderator's sheets open after that.
 */
export function CommentOptions({
  row: { node: comment, collapsible },
  ctx,
  open,
  onClose,
  onBlock,
}: {
  row: CommentRow;
  ctx: CommentThreadContext;
  open: boolean;
  onClose: () => void;
  /** `useBlockActions().confirmBlock` of the screen: it outlives this menu, so its toast always shows. */
  onBlock: (userId: string, handle: string) => void;
}) {
  const remove = useDeleteComment(ctx.postId);
  const authorHandle = handleLabel(comment.authorHandle, comment.authorUsername);
  const isOwn = !!ctx.viewerId && comment.authorId === ctx.viewerId;
  const commentUrl = ctx.commentUrl(comment.id);
  const menu = useSheetFollowUp(open, onClose);
  const mod = useModMenu({
    community: ctx.communityName,
    kind: "comment",
    id: comment.id,
    author: { id: comment.authorId, username: comment.authorUsername },
    menuOpen: open,
    choose: menu.choose,
  });

  const confirmDelete = () =>
    Alert.alert("Delete comment?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate(comment.id) },
    ]);

  return (
    <>
      <Sheet open={open} onClose={onClose} onClosed={menu.onClosed} title="Comment">
        <View className="gap-1">
          <MenuItem icon={Share2} label="Share" onPress={menu.choose(() => void Share.share({ message: commentUrl, url: commentUrl }))} />
          {collapsible && <MenuItem icon={Minus} label="Collapse thread" onPress={menu.choose(() => ctx.onToggleCollapse(comment.id))} />}
          {isOwn && <MenuItem icon={PenLine} label="Edit" onPress={menu.choose(() => ctx.onEdit(comment))} />}
          {isOwn && <MenuItem icon={Trash2} label="Delete" danger onPress={menu.choose(confirmDelete)} />}
          {!isOwn && !!ctx.viewerId && (
            <SafetyMenuItems
              kind="comment"
              id={comment.id}
              author={{ id: comment.authorId, handle: authorHandle }}
              close={onClose}
              onBlock={() => onBlock(comment.authorId, authorHandle)}
            />
          )}
          {mod.rows}
        </View>
      </Sheet>
      {mod.sheets}
    </>
  );
}
