import * as SecureStore from "expo-secure-store";

/**
 * The sign-up proof the register call returned (#306): the app's version of
 * the web's same-browser cookie. With it, the verification link opened in
 * the app signs in at once, and "check your email" can ask whether the email
 * was verified elsewhere. Kept in secure storage, not memory, so it survives
 * Android closing the app while the user is in their mail app. Holds one
 * sign-up; forgotten once it has served.
 */
const KEY = "aresocial.signup-proof";

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export type SignupProof = { email: string; proof: string };

function isSignupProof(value: unknown): value is SignupProof {
  const v = value as Partial<SignupProof> | null;
  return typeof v?.email === "string" && typeof v.proof === "string";
}

export const signupProofStore = {
  async get(): Promise<SignupProof | null> {
    try {
      const raw = await SecureStore.getItemAsync(KEY, OPTIONS);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      return isSignupProof(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },
  /** The proof for `email`, if this device registered it. */
  async forEmail(email: string): Promise<string | null> {
    const saved = await this.get();
    return saved && saved.email.toLowerCase() === email.trim().toLowerCase() ? saved.proof : null;
  },
  async set(value: SignupProof) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(value), OPTIONS);
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY, OPTIONS).catch(() => {});
  },
};
