import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageResponse } from "@aresocial/shared/api";
import { useToast } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { flairKeys } from "./use-flairs";
import { communityKeys } from "./use-posts";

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
 * composer flairs are refetched.
 */
export function useSettingsAction<V>(name: string, run: (vars: V) => Promise<MessageResponse>) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: run,
    onSuccess: ({ message }) => {
      toast(message, "success");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsKeys.detail(name) }),
        queryClient.invalidateQueries({ queryKey: communityKeys.detail(name) }),
        queryClient.invalidateQueries({ queryKey: flairKeys.choice(name) }),
      ]);
    },
    onError: (e) => toast(errorMessage(e), "danger"),
  });
}
