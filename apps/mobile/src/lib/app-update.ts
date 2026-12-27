import { useEffect, useSyncExternalStore } from "react";
import { buildStatus, UPDATE_REQUIRED_MESSAGE, type AppBuilds, type AppPlatform, type BuildStatus } from "@aresocial/shared/app-builds";
import { BUILD_NUMBER, IS_RELEASE, PLATFORM } from "@/lib/config";

/**
 * Whether this build still works (#432). Two things say so: `/config`, asked
 * at launch and on every return to the app (`useAppUpdateCheck`), and the
 * server refusing a request. From then on the app sends nothing except
 * `/config` and sign-outs (`lib/api.ts`), whatever its screens still try.
 *
 * Only the AreSocial app itself is checked, never the dev app. Kept apart
 * from React and from the API client, which both use it.
 */

type AppUpdate = {
  status: BuildStatus;
  /** Where to get the newest build; null until `/config` has said it. */
  downloadUrl: string | null;
  /** Something unsent is on screen, so the update screen waits. */
  held: boolean;
};

let state: AppUpdate = { status: "ok", downloadUrl: null, held: false };
let holds = 0;
const listeners = new Set<() => void>();

function set(change: Partial<AppUpdate>) {
  const next = { ...state, ...change };
  if (next.status === state.status && next.downloadUrl === state.downloadUrl && next.held === state.held) return;
  state = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => state;

export const updateRequired = () => state.status === "update-required";

/** The server refused this build. Only a later answer from `/config` takes that back. */
export function buildRefused() {
  if (IS_RELEASE) set({ status: "update-required" });
}

/** What `/config` says. `afterRefusal`: asked only for the address, so it can't take the refusal back. */
export function applyBuilds(builds: AppBuilds | undefined, { afterRefusal = false } = {}) {
  if (!IS_RELEASE) return;
  const limits = builds?.[PLATFORM as AppPlatform];
  const status = buildStatus(BUILD_NUMBER, limits);
  set({
    status: afterRefusal && updateRequired() ? "update-required" : status,
    // "ok" also stands for limits that make no sense: don't offer their address.
    downloadUrl: limits && status !== "ok" ? limits.downloadUrl : null,
  });
}

/** Keeps the update screen away until the returned function is called. */
export function holdUpdate() {
  holds++;
  set({ held: true });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds--;
    set({ held: holds > 0 });
  };
}

/** `holdUpdate` while `active`: something here would be lost behind the update screen. */
export function useHoldUpdate(active: boolean) {
  useEffect(() => (active ? holdUpdate() : undefined), [active]);
}

export const useAppUpdate = () => useSyncExternalStore(subscribe, read);

/** What a request gets that this build may not send any more, like the server's own answer. */
export const refusedResponse = () => ({
  status: 426,
  ok: false,
  json: async () => ({ error: { code: "UPDATE_REQUIRED", message: UPDATE_REQUIRED_MESSAGE } }),
});

/** Shown while the update screen waits. */
export const COPY_FIRST_MESSAGE = "AreSocial needs an update. Copy your text first, then leave this screen.";
