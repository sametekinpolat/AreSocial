import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { CONFIG_KEY } from "@/hooks/use-app-config";
import { api } from "@/lib/api";
import { applyBuilds, COPY_FIRST_MESSAGE, useAppUpdate } from "@/lib/app-update";
import { IS_RELEASE } from "@/lib/config";
import { useSession } from "@/providers/session";

/** Asks `/config` whether this build still works. A failed answer changes nothing. */
export function useCheckForUpdate() {
  const queryClient = useQueryClient();
  return useCallback(
    async (options?: { afterRefusal?: boolean }) => {
      try {
        const config = await queryClient.fetchQuery({ queryKey: CONFIG_KEY, queryFn: () => api.config(), staleTime: 0 });
        applyBuilds(config.builds, options);
      } catch {
        // Offline, or the server has a problem: never a reason to stop anyone.
      }
    },
    [queryClient]
  );
}

/**
 * Keeps `useAppUpdate` current (#432): checks at launch and on every return to
 * the app, and says once per launch that a newer build is out. Used once, in
 * the root navigator. The dev app is never checked.
 */
export function useAppUpdateCheck() {
  const check = useCheckForUpdate();
  const { status, downloadUrl, held } = useAppUpdate();
  const session = useSession();
  const toast = useToast();
  const required = status === "update-required";

  useEffect(() => {
    if (!IS_RELEASE) return;
    void check();
    let away = AppState.currentState === "background";
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") away = true;
      else if (away) {
        away = false;
        void check();
      }
    });
    return () => subscription.remove();
  }, [check]);

  // Refused before `/config` said where the update is.
  useEffect(() => {
    if (required && !downloadUrl) void check({ afterRefusal: true });
  }, [required, downloadUrl, check]);

  // Allowed again, for example because the minimum was lowered: load what was refused.
  const { reload } = session;
  const wasRequired = useRef(false);
  useEffect(() => {
    if (wasRequired.current && !required) void reload();
    wasRequired.current = required;
  }, [required, reload]);

  useEffect(() => {
    if (required && held) toast(COPY_FIRST_MESSAGE, "warning");
  }, [required, held, toast]);

  const announced = useRef(false);
  const loading = session.status === "loading";
  const member = session.status === "signed-in";
  useEffect(() => {
    if (status !== "update-available" || loading || announced.current) return;
    announced.current = true;
    toast(member ? "A new version of AreSocial is out. Get it from your account menu." : "A new version of AreSocial is out.");
  }, [status, loading, member, toast]);
}
