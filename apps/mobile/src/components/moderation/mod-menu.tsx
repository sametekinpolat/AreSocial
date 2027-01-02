import { useRecyclingState } from "@shopify/flash-list";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "react-native";
import { Ban, Eye, EyeOff, ImageOff, MicOff, Pin, PinOff, ShieldX } from "lucide-react-native";
import { MenuItem } from "@/components/ui";
import { communityKeys } from "@/hooks/use-posts";
import { useRemoveContent, useRemoveLinkPreviewImage, useRestrict, useSetLinkPreviewHidden, useSetPinned } from "@/hooks/use-moderation";
import { useSheetError } from "@/hooks/use-sheet-error";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { RemovalSheet, RestrictSheet } from "./mod-sheets";

/**
 * Moderator rows for a post's or comment's options sheet (#270): remove,
 * pin (posts), hide a post's link preview or, for global moderators,
 * remove its image everywhere (#104), and mute or ban the author. Shown only to moderators with
 * the matching permission, read from the community page's data, which is
 * fetched once the menu opens. Returns the rows for the menu and the
 * sheets to render beside it: the menu's content unmounts when it closes.
 */
export function useModMenu({
  community,
  kind,
  id,
  author,
  isPinned,
  isEvent,
  linkPreview,
  menuOpen,
  choose,
  onRemoved,
}: {
  community: string;
  kind: "post" | "comment";
  id: string;
  author: { id: string; username: string | null };
  isPinned?: boolean;
  /** The post announces an event (#411). */
  isEvent?: boolean;
  /** A link post's preview (#104): whether a moderator hid it, and whether it shows an image. */
  linkPreview?: { hiddenByModerator: boolean; hasImage: boolean } | null;
  /** Loads the permissions only while the menu is open. */
  menuOpen: boolean;
  /** From the menu's `useSheetFollowUp`: a row acts once the menu is gone (#491). */
  choose: (action: () => void) => () => void;
  onRemoved?: () => void;
}) {
  const { status, user } = useSession();
  const signedIn = status === "signed-in";
  const detail = useQuery({
    queryKey: communityKeys.detail(community),
    queryFn: () => api.communities.get(community),
    enabled: signedIn && menuOpen && !!community,
  });
  // These close if a list reuses the card, so they never act on another post (#361).
  const [removing, setRemoving] = useRecyclingState(false, [id]);
  const [restricting, setRestricting] = useRecyclingState<"MUTE" | "BAN" | null>(null, [id]);
  const removeError = useSheetError(removing);
  const restrictError = useSheetError(restricting !== null);
  const remove = useRemoveContent(community, removeError);
  const pin = useSetPinned(community);
  const restrict = useRestrict(community, restrictError);
  const previewHidden = useSetLinkPreviewHidden(community);
  const removeImage = useRemoveLinkPreviewImage(community);

  const viewer = detail.data?.viewer;
  const canPosts = signedIn && !!viewer?.canManagePosts;
  const canRemoveImage = signedIn && !!viewer?.isGlobalModerator && !!linkPreview?.hasImage && !linkPreview.hiddenByModerator;
  const confirmRemoveImage = () =>
    Alert.alert(
      "Remove this preview image?",
      "It's removed from every post with this link, in every community. The title stays, and the image is kept as evidence.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove everywhere", style: "destructive", onPress: () => removeImage.mutate(id) },
      ]
    );
  const canRestrict = signedIn && !!viewer?.canRestrictUsers && !!author.username && author.id !== user?.id;

  const rows =
    canPosts || canRestrict ? (
      <>
        {canPosts && kind === "post" && (
          <MenuItem
            icon={isPinned ? PinOff : Pin}
            label={isPinned ? "Unpin post" : "Pin post"}
            onPress={choose(() => pin.mutate({ id, pinned: !isPinned }))}
          />
        )}
        {canPosts && kind === "post" && linkPreview && (
          <MenuItem
            icon={linkPreview.hiddenByModerator ? Eye : EyeOff}
            label={linkPreview.hiddenByModerator ? "Show link preview" : "Hide link preview"}
            onPress={choose(() => previewHidden.mutate({ id, hidden: !linkPreview.hiddenByModerator }))}
          />
        )}
        {canRemoveImage && <MenuItem icon={ImageOff} label="Remove preview image everywhere" danger onPress={choose(confirmRemoveImage)} />}
        {canPosts && <MenuItem icon={ShieldX} label={`Remove ${kind} as moderator`} danger onPress={choose(() => setRemoving(true))} />}
        {canRestrict && <MenuItem icon={MicOff} label={`Mute u/${author.username}`} onPress={choose(() => setRestricting("MUTE"))} />}
        {canRestrict && <MenuItem icon={Ban} label={`Ban u/${author.username}`} danger onPress={choose(() => setRestricting("BAN"))} />}
      </>
    ) : null;

  const sheets = (
    <>
      <RemovalSheet
        what={kind}
        isEvent={isEvent}
        open={removing}
        pending={remove.isPending}
        error={removeError.message}
        onClose={() => {
          removeError.clear();
          setRemoving(false);
        }}
        onConfirm={(reason) =>
          remove.mutate(
            { kind, id, reason },
            {
              onSuccess: () => {
                setRemoving(false);
                onRemoved?.();
              },
            }
          )
        }
      />
      <RestrictSheet
        open={restricting !== null}
        username={author.username ?? undefined}
        type={restricting ?? "MUTE"}
        pending={restrict.isPending}
        error={restrictError.message}
        onClose={() => {
          restrictError.clear();
          setRestricting(null);
        }}
        onConfirm={(input) => restrict.mutate(input, { onSuccess: () => setRestricting(null) })}
      />
    </>
  );

  return { rows, sheets };
}
