import { Alert, Pressable } from "react-native";
import { useRecyclingState } from "@shopify/flash-list";
import { router } from "expo-router";
import { Ellipsis, PenLine, Trash2 } from "lucide-react-native";
import { deletePostHint } from "@aresocial/shared/validations/events";
import type { PostCardData } from "@aresocial/shared/posts";
import { handleLabel } from "@aresocial/shared/format";
import { useModMenu } from "@/components/moderation/mod-menu";
import { SafetyMenuItems } from "@/components/safety/safety-menu-items";
import { MenuItem, Sheet, useSheetFollowUp, useToast } from "@/components/ui";
import { useBlockActions } from "@/hooks/use-blocks";
import { useDeletePost } from "@/hooks/use-composer";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";

/**
 * "Post options" (#180, #163), like the web's post menu. On your own post:
 * Edit post opens the composer, Delete post asks first. On anyone else's:
 * Report post and Block the author. Moderators also get Pin, Remove and
 * Mute or Ban the author (#270). Nothing for guests. `onDeleted` runs once
 * the post is gone (the post page leaves).
 */
export function PostOptions({
  post,
  onDeleted,
}: {
  post: Pick<PostCardData, "id" | "authorId" | "authorHandle" | "authorUsername" | "communityName" | "isPinned" | "title"> & Partial<Pick<PostCardData, "media" | "event">>;
  /** Runs once the post is gone, or hidden by blocking its author. */
  onDeleted?: () => void;
}) {
  const { status, user } = useSession();
  const { colors } = useTheme();
  const toast = useToast();
  const remove = useDeletePost();
  const { confirmBlock } = useBlockActions();
  // Closes if a list reuses this card, so the menu never acts on another post (#361).
  const [open, setOpen] = useRecyclingState(false, [post.id]);
  const menu = useSheetFollowUp(open, () => setOpen(false), post.id);
  const mod = useModMenu({
    community: post.communityName,
    kind: "post",
    id: post.id,
    author: { id: post.authorId, username: post.authorUsername },
    isPinned: post.isPinned,
    isEvent: !!post.event,
    linkPreview:
      post.media?.kind === "link"
        ? { hiddenByModerator: !!post.media.previewHiddenByModerator, hasImage: !!post.media.preview?.imageUrl }
        : null,
    menuOpen: open,
    choose: menu.choose,
    onRemoved: onDeleted,
  });
  if (status !== "signed-in") return null;
  const isOwn = user?.id === post.authorId;
  const authorHandle = handleLabel(post.authorHandle, post.authorUsername);

  const edit = () => {
    setOpen(false);
    router.push({ pathname: "/compose", params: { edit: post.id } });
  };
  // The same words as the web's confirmation.
  const confirmDelete = () => {
    setOpen(false);
    Alert.alert("Delete post?", deletePostHint(!!post.event), [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          remove.mutate(post.id, {
            onSuccess: () => {
              toast("Post deleted", "success");
              onDeleted?.();
            },
            onError: (e) => toast(errorMessage(e), "danger"),
          }),
      },
    ]);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Post options"
        // It comes before the title, so it says which post it's for (#429).
        accessibilityHint={`Opens options for ${post.title}`}
        disabled={remove.isPending}
        onPress={() => setOpen(true)}
        hitSlop={8}
        className="-mr-2 size-9 items-center justify-center rounded-full active:bg-surface-2"
      >
        <Ellipsis size={20} color={colors["fg-muted"]} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} onClosed={menu.onClosed} title="Post options">
        {isOwn ? (
          <>
            <MenuItem icon={PenLine} label="Edit post" onPress={edit} />
            <MenuItem icon={Trash2} label="Delete post" danger onPress={confirmDelete} />
          </>
        ) : (
          <SafetyMenuItems
            kind="post"
            id={post.id}
            author={{ id: post.authorId, handle: authorHandle }}
            close={() => setOpen(false)}
            // The post is hidden once its author is blocked: its page leaves.
            onBlock={() => confirmBlock(post.authorId, authorHandle, onDeleted)}
          />
        )}
        {mod.rows}
      </Sheet>
      {mod.sheets}
    </>
  );
}
