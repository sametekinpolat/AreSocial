import { Alert } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";

/** Blocking (#89, #163). A block works both ways and the other person isn't told. */
export const blockKeys = { list: ["me", "blocks"] as const };

export function useBlockedUsers() {
  const { status } = useSession();
  return useQuery({ queryKey: blockKeys.list, queryFn: () => api.me.blocks.list(), enabled: status === "signed-in" });
}

/**
 * Blocks or unblocks someone. A block changes what every list shows, so
 * everything is refetched, like the web refreshing every page.
 */
export function useSetBlocked() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, blocked }: { userId: string; blocked: boolean; handle: string }) => api.me.blocks.set(userId, blocked),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/**
 * Block with a confirmation, and unblock straight away, each with a toast.
 * `handle` is how the person is shown ("u/ada").
 */
export function useBlockActions() {
  const setBlocked = useSetBlocked();
  const toast = useToast();
  const run = (userId: string, handle: string, blocked: boolean, onDone?: () => void) =>
    setBlocked.mutate(
      { userId, blocked, handle },
      {
        onSuccess: () => {
          toast(blocked ? `Blocked ${handle}` : `Unblocked ${handle}`, "success");
          onDone?.();
        },
        onError: (e) => toast(errorMessage(e), "danger"),
      }
    );
  return {
    isPending: setBlocked.isPending,
    confirmBlock: (userId: string, handle: string, onDone?: () => void) =>
      Alert.alert(`Block ${handle}?`, BLOCK_EXPLAINER, [
        { text: "Cancel", style: "cancel" },
        { text: "Block", style: "destructive", onPress: () => run(userId, handle, true, onDone) },
      ]),
    unblock: (userId: string, handle: string) => run(userId, handle, false),
  };
}

/** What a block does, as the confirmation says it. */
export const BLOCK_EXPLAINER =
  "You won't see each other's posts, comments or profile, and they can't reply to you. They won't be told. You can unblock them any time.";
