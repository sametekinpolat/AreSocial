import * as SecureStore from "expo-secure-store";
import { cachedTokenStore, type StoredTokens, type TokenStore } from "@aresocial/shared/client";

/**
 * Tokens live only in the device's secure storage (Keychain on iOS,
 * Keystore-backed storage on Android), never in AsyncStorage, state that is
 * persisted elsewhere, or logs (#162).
 */
const KEY = "aresocial.session";

export const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  // Readable after the first unlock, so a refresh can run in the background.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** How long secure storage may take. A call that never answers would hold the launch, or a sign-out, for ever (#373). */
export const STORAGE_TIMEOUT_MS = 5_000;

export class StorageTimeoutError extends Error {
  constructor() {
    super("Secure storage didn't answer.");
    this.name = "StorageTimeoutError";
  }
}

export function withTimeLimit<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new StorageTimeoutError()), STORAGE_TIMEOUT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

function isStoredTokens(value: unknown): value is StoredTokens {
  const v = value as Partial<StoredTokens> | null;
  return (
    typeof v?.accessToken === "string" && typeof v.refreshToken === "string" && typeof v.accessTokenExpiresAt === "string"
  );
}

/** The persisted copy, read straight from secure storage. */
export const secureStorage: TokenStore = {
  async get() {
    const raw = await withTimeLimit(SecureStore.getItemAsync(KEY, SECURE_OPTIONS));
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isStoredTokens(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },
  async set(tokens) {
    await withTimeLimit(SecureStore.setItemAsync(KEY, JSON.stringify(tokens), SECURE_OPTIONS));
  },
  async clear() {
    await withTimeLimit(SecureStore.deleteItemAsync(KEY, SECURE_OPTIONS));
  },
};

/** Told after every save whether the phone kept the session (#373). */
const savedListeners = new Set<(saved: boolean) => void>();

export function onSessionSaved(listener: (saved: boolean) => void) {
  savedListeners.add(listener);
  return () => {
    savedListeners.delete(listener);
  };
}

/**
 * What the app uses: secure storage with an in-memory copy (#208), so the
 * Keychain/Keystore is read once per launch instead of on every request.
 * The API client and the session provider share it, so a sign-out from
 * either is seen by both.
 */
export const secureTokens = cachedTokenStore(secureStorage, (saved) => savedListeners.forEach((listener) => listener(saved)));

/** Pauses between tries when a read fails: about a second in all. */
export const READ_RETRY_PAUSES_MS = [200, 300, 500];

/**
 * The saved session at launch: a read that fails is tried again, because
 * storage can fail for a moment (#373). One that never answers isn't: the
 * user has waited long enough. Throws when it still can't be read.
 */
export async function readSavedSession(): Promise<StoredTokens | null> {
  for (const pause of READ_RETRY_PAUSES_MS) {
    try {
      return await secureTokens.get();
    } catch (error) {
      if (error instanceof StorageTimeoutError) throw error;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
  return secureTokens.get();
}
