import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, MicOff, Pin, PinOff, ShieldX } from "lucide-react-native";
import { MenuItem } from "@/components/ui";
import { communityKeys } from "@/hooks/use-posts";
import { useRemoveContent, useRestrict, useSetPinned } from "@/hooks/use-moderation";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { RemovalSheet, RestrictSheet } from "./mod-sheets";

/**
 * Moderator rows for a post's or comment's options sheet (#270): remove,
 * pin (posts), and mute or ban the author. Shown only to moderators with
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
  menuOpen,
  closeMenu,
  onRemoved,
}: {
  community: string;
  kind: "post" | "comment";
  id: string;
  author: { id: string; username: string | null };
  isPinned?: boolean;
  /** Loads the permissions only while the menu is open. */
  menuOpen: boolean;
  closeMenu: () => void;
  onRemoved?: () => void;
}) {
  const { status, user } = useSession();
  const signedIn = status === "signed-in";
  const detail = useQuery({
    queryKey: communityKeys.detail(community),
    queryFn: () => api.communities.get(community),
    enabled: signedIn && menuOpen && !!community,
  });
  const [removing, setRemoving] = useState(false);
  const [restricting, setRestricting] = useState<"MUTE" | "BAN" | null>(null);
  const remove = useRemoveContent(community);
  const pin = useSetPinned(community);
  const restrict = useRestrict(community);

  const viewer = detail.data?.viewer;
  const canPosts = signedIn && !!viewer?.canManagePosts;
  const canRestrict = signedIn && !!viewer?.canRestrictUsers && !!author.username && author.id !== user?.id;
  const from = (action: () => void) => () => {
    closeMenu();
    action();
  };

  const rows =
    canPosts || canRestrict ? (
      <>
        {canPosts && kind === "post" && (
          <MenuItem
            icon={isPinned ? PinOff : Pin}
            label={isPinned ? "Unpin post" : "Pin post"}
            onPress={from(() => pin.mutate({ id, pinned: !isPinned }))}
          />
        )}
        {canPosts && <MenuItem icon={ShieldX} label={`Remove ${kind} as moderator`} danger onPress={from(() => setRemoving(true))} />}
        {canRestrict && <MenuItem icon={MicOff} label={`Mute u/${author.username}`} onPress={from(() => setRestricting("MUTE"))} />}
        {canRestrict && <MenuItem icon={Ban} label={`Ban u/${author.username}`} danger onPress={from(() => setRestricting("BAN"))} />}
      </>
    ) : null;

  const sheets = (
    <>
      <RemovalSheet
        what={kind}
        open={removing}
        pending={remove.isPending}
        onClose={() => setRemoving(false)}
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
        onClose={() => setRestricting(null)}
        onConfirm={(input) => restrict.mutate(input, { onSuccess: () => setRestricting(null) })}
      />
    </>
  );

  return { rows, sheets };
}
