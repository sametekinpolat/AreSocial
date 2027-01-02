import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageResponse } from "@aresocial/shared/api";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { directoryKey } from "./use-communities";
import { flairKeys } from "./use-flairs";
import { reloadMyCommunities } from "./use-my-communities";
import { communityKeys } from "./use-posts";
import type { SheetError } from "./use-sheet-error";

/**
 * Managing a community (#271): rules, the moderator team and its status, the
 * web's Rules and Team & community tabs. The server checks every permission.
 */

export const settingsKeys = { detail: (name: string) => ["community-settings", name.toLowerCase()] as const };

export function useCommunitySettings(name: string) {
  const { status } = useSession();
  return useQuery({
    queryKey: settingsKeys.detail(name),
    queryFn: () => api.communities.settings.get(name),
    enabled: status === "signed-in",
  });
}

/**
 * One settings change: a toast with the server's message, then the settings
 * and the community page (rules, flairs, moderators, closed) and its
 * composer flairs are refetched. `listed`: it also changes how the community
 * is listed (closed, deleted, a new owner), so the lists reload too (#426).
 * A `CONFLICT` reloads as well: someone else changed something first, and
 * trying again needs the current settings (#381). `sheet`: the sheet it runs
 * from shows what failed, instead of a toast (#491).
 */
export function useSettingsAction<V>(name: string, run: (vars: V) => Promise<MessageResponse>, { listed = false, sheet }: { listed?: boolean; sheet?: SheetError } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const reload = () => {
    // Not waited for: nothing on this screen shows it.
    if (listed) void reloadMyCommunities(queryClient);
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: settingsKeys.detail(name) }),
      queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) }),
      queryClient.invalidateQueries({ queryKey: flairKeys.choice(name) }),
      ...(listed ? [queryClient.invalidateQueries({ queryKey: directoryKey })] : []),
    ]);
  };
  return useMutation({
    mutationFn: run,
    onMutate: () => sheet?.start(),
    onSuccess: ({ message }) => {
      toast(message, "success");
      return reload();
    },
    onError: (e, _vars, fail) => {
      if (fail) fail(errorMessage(e));
      else toast(errorMessage(e), "danger");
      return isApiError(e, "CONFLICT") ? reload() : undefined;
    },
  });
}
