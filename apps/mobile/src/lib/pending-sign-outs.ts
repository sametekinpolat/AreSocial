import * as SecureStore from "expo-secure-store";
import { api } from "@/lib/api";
import { SECURE_OPTIONS, withTimeLimit } from "@/lib/secure-tokens";

/**
 * Sessions signed out on this phone that the server hasn't confirmed yet
 * (#372). Signing out doesn't wait for the network, so the refresh token is
 * kept here, in secure storage, until the server has ended its session. The
 * app only ever uses it for that, never to sign in.
 */
const KEY = "aresocial.pending-sign-outs";

/** How often the open app tries again. */
export const SIGN_OUT_RETRY_MS = 60_000;

let lastChange: Promise<void> = Promise.resolve();
let finishing: Promise<void> | null = null;

/** Empty too when the list is damaged or can't be read: nothing here may stop a sign-out or a launch. */
async function list(): Promise<string[]> {
  try {
    const saved: unknown = JSON.parse((await withTimeLimit(SecureStore.getItemAsync(KEY, SECURE_OPTIONS))) ?? "[]");
    return Array.isArray(saved) ? saved.filter((token): token is string => typeof token === "string") : [];
  } catch {
    return [];
  }
}

/** One change at a time, so an answer that arrives during a sign-out can't undo its save. */
function change(update: (tokens: string[]) => string[]): Promise<void> {
  const run = lastChange.then(async () => {
    const tokens = update(await list());
    if (tokens.length) await withTimeLimit(SecureStore.setItemAsync(KEY, JSON.stringify(tokens), SECURE_OPTIONS));
    else await withTimeLimit(SecureStore.deleteItemAsync(KEY, SECURE_OPTIONS));
  });
  lastChange = run.catch(() => {});
  return run;
}

export const pendingSignOuts = {
  add: (refreshToken: string) => change((tokens) => [...tokens.filter((token) => token !== refreshToken), refreshToken]),

  has: async (refreshToken: string) => (await list()).includes(refreshToken),

  /** Tries to end every session on the list, once each. One run at a time; never throws. */
  finish(): Promise<void> {
    finishing ??= (async () => {
      const tried = new Set<string>();
      for (;;) {
        // Read again each time: someone may sign out while a request hangs.
        const next = (await list()).find((token) => !tried.has(token));
        if (!next) return;
        tried.add(next);
        const ended = await api.auth.endSession(next).catch(() => false);
        if (ended) await change((tokens) => tokens.filter((token) => token !== next)).catch(() => {});
      }
    })().finally(() => {
      finishing = null;
    });
    return finishing;
  },
};
