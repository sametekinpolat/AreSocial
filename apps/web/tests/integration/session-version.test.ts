import bcrypt from "bcryptjs";
import type { JWT } from "next-auth/jwt";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { changePassword } from "@/lib/services/settings";
import { checkSessionToken, issueSessionProof } from "@/lib/services/session-version";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { expectOk, makeUser } from "./factories";

const CURRENT = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";
const RECHECK_MS = AUTH_LIMITS.sessionRecheckMinutes * 60_000;

const makePasswordUser = async () => makeUser({ passwordHash: await bcrypt.hash(CURRENT, 4) });

/** The token NextAuth would hold right after sign-in. */
async function signedInToken(userId: string, now = Date.now()) {
  const token = await checkSessionToken({ id: userId }, { signedIn: true, trigger: "signIn", now });
  return token!;
}

/** The same token on a later request, once the recheck interval has passed. */
const later = (token: JWT) => checkSessionToken({ ...token }, { signedIn: false, now: Date.now() + RECHECK_MS });

describe("checkSessionToken", () => {
  it("stamps the account's version at sign-in and keeps the token while it matches", async () => {
    const user = await makePasswordUser();
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: 3 } });

    const token = await signedInToken(user.id);
    expect(token).toMatchObject({ id: user.id, sessionVersion: 3 });
    expect(await later(token)).toMatchObject({ id: user.id, sessionVersion: 3 });
  });

  it("carries the profile photo from sign-in, and picks up a new one on recheck", async () => {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { image: "https://media.test/one.webp" } });
    const token = await signedInToken(user.id);
    expect(token.picture).toBe("https://media.test/one.webp");

    // Changed in the app or another browser: no update() in this one.
    await prisma.user.update({ where: { id: user.id }, data: { image: "https://media.test/two.webp" } });
    expect((await later(token))!.picture).toBe("https://media.test/two.webp");
  });

  it("refuses tokens issued before web sessions existed (#266), whatever their version", async () => {
    const user = await makePasswordUser();
    expect(await later({ id: user.id })).toBeNull();
  });

  it("skips the database within the recheck interval", async () => {
    const user = await makePasswordUser();
    const token = await signedInToken(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });

    const now = token.checkedAt! + RECHECK_MS - 1;
    expect(await checkSessionToken({ ...token }, { signedIn: false, now })).not.toBeNull();
  });

  it("picks up a forced username change and the new name on recheck (#140)", async () => {
    const user = await makeUser({ username: "Bad Name", mustChooseUsername: true });
    const token = await signedInToken(user.id);

    expect(await later(token)).toMatchObject({ mustChooseUsername: true });

    await prisma.user.update({ where: { id: user.id }, data: { username: "good_name", mustChooseUsername: false } });
    const updated = await checkSessionToken({ ...token }, { signedIn: false, trigger: "update", session: {} });
    expect(updated).toMatchObject({ username: "good_name", mustChooseUsername: false });
  });

  it("ignores username and mustSetPassword in an update() payload (#198)", async () => {
    const user = await makeUser({ username: null });
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });
    const token = await signedInToken(user.id);
    token.mustSetPassword = true;

    const updated = await checkSessionToken(
      { ...token },
      { signedIn: false, trigger: "update", session: { username: "someone_else", mustSetPassword: false } }
    );
    expect(updated).not.toBeNull();
    expect(updated!.username).toBeUndefined();
    expect(updated!.mustSetPassword).toBe(true);
  });

  it("clears mustSetPassword on update() once the account has set a password (#198)", async () => {
    const user = await makeUser();
    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: true } });
    const token = await signedInToken(user.id);
    token.mustSetPassword = true;

    await prisma.user.update({ where: { id: user.id }, data: { mustSetPassword: false } });
    const updated = await checkSessionToken({ ...token }, { signedIn: false, trigger: "update", session: {} });
    expect(updated).toMatchObject({ mustSetPassword: false });
  });

  it("drops a username the token holds but the account does not (#198)", async () => {
    const user = await makeUser({ username: null });
    const token = await signedInToken(user.id);
    token.username = "forged_name";
    expect((await later(token))!.username).toBeUndefined();
  });

  it("ends the session of a deleted account", async () => {
    const user = await makePasswordUser();
    const token = await signedInToken(user.id);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await later(token)).toBeNull();
  });
});

describe("changePassword signs other sessions out", () => {
  // The settings action passes this browser's session id, so its row stays (#266).
  const change = (userId: string, keepSid: string | null = null) =>
    changePassword(userId, { currentPassword: CURRENT, password: STRONG, confirm: STRONG }, { webSessionId: keepSid });

  it("drops tokens issued before the change, but not the one that made it", async () => {
    const user = await makePasswordUser();
    const otherDevice = await signedInToken(user.id);
    const thisDevice = await signedInToken(user.id);

    const { sessionProof } = expectOk(await change(user.id, thisDevice.sid!));

    // The settings action passes the proof to update() for its own session.
    const kept = await checkSessionToken({ ...thisDevice }, { signedIn: false, trigger: "update", session: { sessionProof } });
    expect(kept).toMatchObject({ id: user.id, sessionVersion: 1 });
    expect(await later(kept!)).toMatchObject({ id: user.id, sessionVersion: 1 });

    expect(await later(otherDevice)).toBeNull();
  });

  it("refuses update() from an old token without a valid proof", async () => {
    const user = await makePasswordUser();
    const other = await makePasswordUser();
    const token = await signedInToken(user.id);
    expectOk(await change(user.id));

    const update = (session: unknown, now = Date.now()) =>
      checkSessionToken({ ...token }, { signedIn: false, trigger: "update", session, now });

    expect(await update(undefined)).toBeNull();
    expect(await update({ sessionProof: "1.0.forged" })).toBeNull();
    // A proof for someone else's account, or for another version.
    expect(await update({ sessionProof: issueSessionProof(other.id, 1) })).toBeNull();
    expect(await update({ sessionProof: issueSessionProof(user.id, 2) })).toBeNull();
    // An expired proof.
    const old = Date.now() - AUTH_LIMITS.sessionProofTtlMinutes * 60_000 - 1;
    expect(await update({ sessionProof: issueSessionProof(user.id, 1, old) })).toBeNull();
  });
});
