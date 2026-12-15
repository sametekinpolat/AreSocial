import * as SecureStore from "expo-secure-store";
import { secureStorage, secureTokens } from "@/lib/secure-tokens";

const tokens = { accessToken: "a", accessTokenExpiresAt: "2026-12-12T12:15:00.000Z", refreshToken: "r" };

describe("secureTokens", () => {
  beforeEach(async () => secureTokens.clear());

  it("keeps tokens only in secure storage, readable after first unlock on this device", async () => {
    await secureTokens.set(tokens);
    expect(await secureTokens.get()).toEqual(tokens);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("aresocial.session", JSON.stringify(tokens), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  });

  it("clears them", async () => {
    await secureTokens.set(tokens);
    await secureTokens.clear();
    expect(await secureTokens.get()).toBeNull();
  });

  it("ignores anything that isn't a whole session", async () => {
    await SecureStore.setItemAsync("aresocial.session", "not json");
    expect(await secureStorage.get()).toBeNull();
    await SecureStore.setItemAsync("aresocial.session", JSON.stringify({ accessToken: "a" }));
    expect(await secureStorage.get()).toBeNull();
  });

  it("reads secure storage once, then answers from memory (#208)", async () => {
    await secureTokens.set(tokens);
    jest.mocked(SecureStore.getItemAsync).mockClear();
    expect(await secureTokens.get()).toEqual(tokens);
    expect(await secureTokens.get()).toEqual(tokens);
    expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
  });
});
