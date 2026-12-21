import bcrypt from "bcryptjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendSignInMethodEmail } from "@/lib/mail";
import {
  addPassword,
  disconnectProvider,
  linkedSignInProviders,
  onProviderLinked,
  providerSignInAllowed,
} from "@/lib/services/sign-in-methods";
import { getAccountSettings } from "@/lib/services/settings";
import { expectFail, expectOk, makeUser } from "./factories";

/** Settings → Sign-in methods (#147). */

const STRONG = "correct-Horse-battery-staple-91";

const link = (userId: string, provider: string, providerAccountId = `${provider}-${userId}`) =>
  prisma.account.create({ data: { userId, type: "oauth", provider, providerAccountId } });

const providers = async (userId: string) =>
  (await prisma.account.findMany({ where: { userId }, select: { provider: true } })).map((a) => a.provider).sort();

afterEach(() => vi.unstubAllEnvs());

describe("disconnectProvider", () => {
  it("removes a provider when a password is left, and emails the account", async () => {
    const user = await makeUser({ passwordHash: "x", email: "ada@example.test" });
    await link(user.id, "github");

    expect(expectOk(await disconnectProvider(user.id, "github"))).toBeUndefined();
    expect(await providers(user.id)).toEqual([]);
    expect(sendSignInMethodEmail).toHaveBeenCalledWith("ada@example.test", { change: "removed", method: "GitHub" });
  });

  it("removes one provider when another is left", async () => {
    const user = await makeUser();
    await link(user.id, "github");
    await link(user.id, "microsoft-entra-id");

    expectOk(await disconnectProvider(user.id, "github"));
    expect(await providers(user.id)).toEqual(["microsoft-entra-id"]);
  });

  it("never removes the last way to sign in", async () => {
    const user = await makeUser();
    await link(user.id, "github");

    expectFail(await disconnectProvider(user.id, "github"), "CONFLICT");
    expect(await providers(user.id)).toEqual(["github"]);
    expect(sendSignInMethodEmail).not.toHaveBeenCalled();
  });

  it("lets only one of two racing disconnects leave the account without a way in", async () => {
    const user = await makeUser();
    await link(user.id, "github");
    await link(user.id, "microsoft-entra-id");

    const results = await Promise.all([disconnectProvider(user.id, "github"), disconnectProvider(user.id, "microsoft-entra-id")]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await providers(user.id)).toHaveLength(1);
  });

  it("refuses a provider that isn't connected, and touches only the caller's accounts", async () => {
    const user = await makeUser({ passwordHash: "x" });
    const other = await makeUser({ passwordHash: "x" });
    await link(other.id, "github");

    expectFail(await disconnectProvider(user.id, "github"), "NOT_FOUND");
    expect(await providers(other.id)).toEqual(["github"]);
  });
});

describe("addPassword", () => {
  it("gives an OAuth-only account a password, and emails it", async () => {
    const user = await makeUser({ email: "oauth@example.test" });
    await link(user.id, "github");

    expectOk(await addPassword(user.id, { password: STRONG, confirm: STRONG }));
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await bcrypt.compare(STRONG, saved.passwordHash!)).toBe(true);
    expect(sendSignInMethodEmail).toHaveBeenCalledWith("oauth@example.test", { change: "added", method: "Email & password" });

    // Now GitHub can go.
    expectOk(await disconnectProvider(user.id, "github"));
  });

  it("refuses accounts that already have a password, weak passwords and mismatches", async () => {
    const withPassword = await makeUser({ passwordHash: "x" });
    expectFail(await addPassword(withPassword.id, { password: STRONG, confirm: STRONG }), "CONFLICT");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: withPassword.id } })).passwordHash).toBe("x");

    const user = await makeUser();
    expectFail(await addPassword(user.id, { password: "password123", confirm: "password123" }), "INVALID");
    expectFail(await addPassword(user.id, { password: STRONG, confirm: `${STRONG}x` }), "INVALID");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash).toBeNull();
    expect(sendSignInMethodEmail).not.toHaveBeenCalled();
  });
});

describe("onProviderLinked", () => {
  it("emails when a provider is added to an account that had another way in", async () => {
    const withPassword = await makeUser({ passwordHash: "x", email: "pw@example.test" });
    await link(withPassword.id, "github");
    expect(await onProviderLinked(withPassword.id, "github")).toBe(true);
    expect(sendSignInMethodEmail).toHaveBeenCalledWith("pw@example.test", { change: "added", method: "GitHub" });
  });

  it("sends nothing for an OAuth sign-up's first provider", async () => {
    const fresh = await makeUser();
    await link(fresh.id, "github");
    expect(await onProviderLinked(fresh.id, "github")).toBe(false);
    expect(sendSignInMethodEmail).not.toHaveBeenCalled();
  });
});

describe("account settings", () => {
  it("lists providers once, and offers only the configured ones", async () => {
    const user = await makeUser();
    await link(user.id, "github", "a");
    await link(user.id, "github", "b");

    vi.stubEnv("AUTH_GITHUB_ID", "id");
    vi.stubEnv("AUTH_GITHUB_SECRET", "secret");
    expect(await getAccountSettings(user.id)).toMatchObject({ linkedProviders: ["github"], availableProviders: ["github"] });

    vi.stubEnv("AUTH_GITHUB_ID", "");
    expect(await getAccountSettings(user.id)).toMatchObject({ availableProviders: [] });
  });

  it("offers Microsoft only when both of its keys are set (#38)", async () => {
    const user = await makeUser();
    vi.stubEnv("AUTH_GITHUB_ID", "");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ID", "id");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "");
    expect(await getAccountSettings(user.id)).toMatchObject({ availableProviders: [] });

    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "secret");
    expect(await getAccountSettings(user.id)).toMatchObject({ availableProviders: ["microsoft-entra-id"] });
  });
});

describe("Microsoft (#38)", () => {
  const microsoft = { provider: "microsoft-entra-id", providerAccountId: "00000000-0000-0000-0000-0000000000a1" };

  it("signs in nobody with an unlinked Microsoft account, and creates nothing", async () => {
    const user = await makeUser();
    expect(await providerSignInAllowed({ ...microsoft, signedInUserId: null })).toBe(false);
    // Signed in: Settings → Sign-in methods links it to them.
    expect(await providerSignInAllowed({ ...microsoft, signedInUserId: user.id })).toBe(true);
    expect(await prisma.account.count()).toBe(0);

    await link(user.id, microsoft.provider, microsoft.providerAccountId);
    expect(await providerSignInAllowed({ ...microsoft, signedInUserId: null })).toBe(true);
  });

  it("links one Microsoft account to one AreSocial account only", async () => {
    const [ada, bob] = [await makeUser(), await makeUser()];
    await link(ada.id, microsoft.provider, microsoft.providerAccountId);
    await expect(link(bob.id, microsoft.provider, microsoft.providerAccountId)).rejects.toThrow();
    expect(await providers(bob.id)).toEqual([]);
  });

  it("emails on link and unlink like GitHub", async () => {
    const user = await makeUser({ passwordHash: await bcrypt.hash(STRONG, 4) });
    await link(user.id, microsoft.provider, microsoft.providerAccountId);
    expect(await onProviderLinked(user.id, microsoft.provider)).toBe(true);
    expectOk(await disconnectProvider(user.id, microsoft.provider));
    expect(vi.mocked(sendSignInMethodEmail).mock.calls.map(([, info]) => info)).toEqual([
      { change: "added", method: "Microsoft" },
      { change: "removed", method: "Microsoft" },
    ]);
  });

  it("lists the linked providers that can still sign in, for confirming account deletion", async () => {
    const user = await makeUser();
    await link(user.id, "github");
    await link(user.id, microsoft.provider, microsoft.providerAccountId);
    vi.stubEnv("AUTH_GITHUB_ID", "id");
    vi.stubEnv("AUTH_GITHUB_SECRET", "secret");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_ID", "id");
    vi.stubEnv("AUTH_MICROSOFT_ENTRA_ID_SECRET", "secret");
    expect(await linkedSignInProviders(user.id)).toEqual(["github", "microsoft-entra-id"]);

    vi.stubEnv("AUTH_GITHUB_ID", "");
    expect(await linkedSignInProviders(user.id)).toEqual(["microsoft-entra-id"]);
  });
});
