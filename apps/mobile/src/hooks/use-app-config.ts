import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_UNIVERSITY_DOMAINS, type AppConfig } from "@aresocial/shared/university";
import { DEFAULT_UPLOAD_SWITCHES, type UploadSwitches } from "@aresocial/shared/upload-switches";
import { api } from "@/lib/api";

export const CONFIG_KEY = ["config"];

/** Until the server answers: the default domains and upload switches; the server checks again on submit. */
const FALLBACK: AppConfig = {
  universityEmailDomains: [...DEFAULT_UNIVERSITY_DOMAINS],
  staffEmailDomains: [],
  uploads: DEFAULT_UPLOAD_SWITCHES,
};

function useConfigQuery() {
  return useQuery({ queryKey: CONFIG_KEY, queryFn: () => api.config(), staleTime: 60 * 60 * 1000 });
}

/** `GET /api/v1/config` (#274): the allowed sign-up domains, from the server so they're never listed twice. */
export function useAppConfig(): AppConfig {
  return useConfigQuery().data ?? FALLBACK;
}

/**
 * Which uploads are on right now (#331), from the same config. The domains
 * rarely change, but a switch can flip any time: `refreshOnMount` asks again
 * when a screen that uploads opens, and `refresh` after the server refused
 * an upload, so the screen catches up at once.
 */
export function useUploadSwitches({ refreshOnMount = false }: { refreshOnMount?: boolean } = {}): {
  switches: UploadSwitches;
  refresh: () => void;
} {
  const queryClient = useQueryClient();
  const query = useConfigQuery();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: CONFIG_KEY });
  useEffect(() => {
    if (refreshOnMount) void queryClient.invalidateQueries({ queryKey: CONFIG_KEY });
  }, [refreshOnMount, queryClient]);
  // A config cached from before #331 has no `uploads`.
  return { switches: query.data?.uploads ?? DEFAULT_UPLOAD_SWITCHES, refresh };
}
