import * as SecureStore from "expo-secure-store";
import { PROTECT_ACCOUNT_SNOOZE_DAYS } from "@aresocial/shared/two-factor";

/**
 * "Not now" on "Protect your account" (#350): which account said it, and
 * until when, so someone else on this phone still sees theirs.
 */
const KEY = "aresocial.protect-account-snooze";
const DAY = 24 * 60 * 60_000;

export const protectAccountSnooze = {
  async active(userId: string, now = Date.now()): Promise<boolean> {
    const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
    const [id, until] = raw?.split("|") ?? [];
    return id === userId && Number(until) > now;
  },
  async start(userId: string, now = Date.now()) {
    await SecureStore.setItemAsync(KEY, `${userId}|${now + PROTECT_ACCOUNT_SNOOZE_DAYS * DAY}`).catch(() => {});
  },
};
