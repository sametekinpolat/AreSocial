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

function isStoredTokens(value: unknown): value is StoredTokens {
  const v = value as Partial<StoredTokens> | null;
  return (
    typeof v?.accessToken === "string" && typeof v.refreshToken === "string" && typeof v.accessTokenExpiresAt === "string"
  );
}

/** The persisted copy, read straight from secure storage. */
export const secureStorage: TokenStore = {
  async get() {
    const raw = await SecureStore.getItemAsync(KEY, SECURE_OPTIONS);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isStoredTokens(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },
  async set(tokens) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(tokens), SECURE_OPTIONS);
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY, SECURE_OPTIONS);
  },
};

/**
 * What the app uses: secure storage with an in-memory copy (#208), so the
 * Keychain/Keystore is read once per launch instead of on every request.
 * The API client and the session provider share it, so a sign-out from
 * either is seen by both.
 */
export const secureTokens = cachedTokenStore(secureStorage);
