"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_UPLOAD_SWITCHES, type UploadSwitches } from "@aresocial/shared/upload-switches";
import { getUploadSwitchesAction } from "@/actions/media";

/*
 * Which uploads are on right now (#331), shared by every component on the
 * page: one request, however many editors read it. Until the server answers,
 * the defaults (photos on, video off); the server checks again on every
 * upload ticket either way.
 */

let current: UploadSwitches = DEFAULT_UPLOAD_SWITCHES;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Asks the server again, e.g. when a composer opens or an upload was refused. */
export function refreshUploadSwitches(): Promise<void> {
  // eslint-disable-next-line no-restricted-syntax -- a failed request keeps the last answer
  loading ??= getUploadSwitchesAction()
    .then((next) => {
      current = next;
      for (const listener of listeners) listener();
    })
    .catch(() => {})
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** The upload switches; `refreshOnMount` checks the server when the component opens. */
export function useUploadSwitches({ refreshOnMount = false }: { refreshOnMount?: boolean } = {}): UploadSwitches {
  useEffect(() => {
    if (refreshOnMount) void refreshUploadSwitches();
  }, [refreshOnMount]);
  return useSyncExternalStore(subscribe, () => current, () => DEFAULT_UPLOAD_SWITCHES);
}
