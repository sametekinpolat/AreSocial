import * as SecureStore from "expo-secure-store";

/**
 * This phone's remembered-device token (#350): with it, a password sign-in
 * skips the two-factor code. Kept in secure storage only. Signing out keeps
 * it, that's its purpose; it is dropped when the server asks for a code
 * anyway, because the token has expired, was forgotten, or belongs to
 * another account.
 */
const KEY = "aresocial.trusted-device";

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const trustedDeviceStore = {
  /** Null when there is none, or it can't be read: the sign-in then just asks for a code. */
  async get(): Promise<string | null> {
    return SecureStore.getItemAsync(KEY, OPTIONS).catch(() => null);
  },
  async set(token: string) {
    await SecureStore.setItemAsync(KEY, token, OPTIONS).catch(() => {});
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY, OPTIONS).catch(() => {});
  },
};
