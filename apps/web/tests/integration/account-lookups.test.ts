import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { Client } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { severalAccountsText } from "@/lib/evidence/query";
import {
  sendEmailChangeEmail,
  sendPasswordResetEmail,
  sendSignUpAttemptEmail,
  sendVerificationEmail,
} from "@/lib/mail";
import { registerUser, resendVerificationEmail } from "@/lib/services/account";
import { findUsersForBadges } from "@/lib/services/badges";
import { findMediaEvidence } from "@/lib/services/evidence";
import { exportActivityRecords, lookUpActivityRecords } from "@/lib/services/legal-records";
import { verifyPasswordLogin } from "@/lib/services/login";
import { requestPasswordReset } from "@/lib/services/password-reset";
import { search } from "@/lib/services/search";
import { confirmEmailChange, requestEmailChange, requestMembershipChange } from "@/lib/services/settings";
import { newSignupProof, signInAfterVerification } from "@/lib/services/signup-proof";
import { checkUsername } from "@/lib/services/users";
import { parseSearchParams } from "@aresocial/shared/validations/search";
import { AGREED, expectFail, expectOk, makeCommunity, makeGlobalModerator, makePost, makeUser } from "./factories";

/**
 * #417: a username, email or community name means exactly that one, in any
 * case. The names differ only where one has an underscore.
 */

const PASSWORD = "Strong-Password-For-Tests-9";
const REASON = "Court order 2026/123";
let ipSeq = 0;
const ip = () => `10.77.${Math.floor(ipSeq / 250)}.${(ipSeq++ % 250) + 1}`;
const signUp = (email: string, username: string, signupProof?: string) =>
  registerUser({ email, username, password: PASSWORD, confirmPassword: PASSWORD, ...AGREED }, ip(), { signupProof });

/** A member with a proven university address. */
async function member(username: string, email: string) {
  const user = await makeUser({ username, email, passwordHash: await bcrypt.hash(PASSWORD, 4) });
  return prisma.user.update({ where: { id: user.id }, data: { universityEmail: email, universityEmailVerifiedAt: new Date() } });
}

async function globalModerator() {
  const user = await makeUser();
  await makeGlobalModerator(user);
  return user;
}

const deletedAccount = (username: string, email: string) =>
  prisma.deletedAccount.create({
    data: { id: crypto.randomUUID(), username, email, universityEmail: email, reservesUsername: true },
  });

describe("university addresses", () => {
  beforeEach(async () => {
    await member("first", "a.b@example.test");
    await deletedAccount("second", "c.d@example.test");
  });

  it.each(["a_b@example.test", "c_d@example.test"])("lets %s sign up", async (email) => {
    expectOk(await signUp(email, "newcomer"));
    expect(await prisma.user.count({ where: { username: "newcomer" } })).toBe(1);
    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(sendSignUpAttemptEmail).not.toHaveBeenCalled();
  });

  it.each(["A.B@example.test", "C.D@example.test"])("still counts %s as held", async (email) => {
    expectOk(await signUp(email, "newcomer"));
    expect(await prisma.user.count({ where: { username: "newcomer" } })).toBe(0);
    expect(sendSignUpAttemptEmail).toHaveBeenCalledTimes(1);
  });

  it("can be changed to a free one, and not to a held one", async () => {
    const user = await member("mover", "mover@example.test");
    const change = (email: string) => requestMembershipChange(user.id, { email, password: PASSWORD });

    expectFail(await change("A.B@example.test"), "CONFLICT");
    expectFail(await change("C.D@example.test"), "CONFLICT");
    expectOk(await change("a_b@example.test"));
    expectOk(await confirmEmailChange(user.id, vi.mocked(sendEmailChangeEmail).mock.lastCall![1]));
    expect(await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).toMatchObject({ universityEmail: "a_b@example.test" });
  });
});

describe("contact addresses", () => {
  it("sign in and reset the password in any case, and only for that address", async () => {
    const user = await member("first", "A.b@Example.test");

    expect(await verifyPasswordLogin("a.B@example.TEST", PASSWORD, ip())).toMatchObject({ ok: true, account: { id: user.id } });
    expect(await verifyPasswordLogin("a_b@example.test", PASSWORD, ip())).toEqual({ ok: false, reason: "INVALID" });

    expectOk(await requestPasswordReset({ email: "a_b@example.test" }, ip()));
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    expectOk(await requestPasswordReset({ email: "a.b@example.test" }, ip()));
    expect(sendPasswordResetEmail).toHaveBeenCalledExactlyOnceWith("A.b@Example.test", expect.any(String), expect.any(Number));
  });

  it("belong to one account, whatever the capitals", async () => {
    await member("first", "First@example.test");
    await expect(makeUser({ email: "first@EXAMPLE.test" })).rejects.toMatchObject({ code: "P2002" });
  });

  it("say so when the new one is the current one or taken, in any case", async () => {
    const user = await makeUser({ email: "Mine@personal.test", passwordHash: await bcrypt.hash(PASSWORD, 4) });
    await makeUser({ email: "Taken@personal.test" });
    const change = (email: string) => requestEmailChange(user.id, { email, password: PASSWORD });

    expect(await change("mine@personal.test")).toMatchObject({ ok: false, code: "CONFLICT", error: "That's already your email." });
    expect(await change("taken@personal.test")).toMatchObject({ ok: false, code: "CONFLICT", error: "That email is already in use." });
    expectOk(await change("mi_e@personal.test"));
  });

  it("get a new verification link at the stored address, which replaces the old one and keeps the sign-up's proof", async () => {
    const proof = newSignupProof();
    expectOk(await signUp("ada@example.test", "ada", proof));
    const oldToken = vi.mocked(sendVerificationEmail).mock.lastCall![1];

    expectOk(await resendVerificationEmail("ADA@example.test", ip()));
    await vi.waitFor(() => expect(sendVerificationEmail).toHaveBeenCalledTimes(2));
    const [address, newToken] = vi.mocked(sendVerificationEmail).mock.lastCall!;
    expect(address).toBe("ada@example.test");
    expect(await signInAfterVerification(oldToken, proof)).toBeNull();
    expect(await signInAfterVerification(newToken, proof)).toMatchObject({ username: "ada" });
  });
});

describe("usernames", () => {
  it("stay retired in any case, and leave other names free", async () => {
    // Older deleted accounts can have capitals, from before #140.
    await deletedAccount("Gone1name", "gone@example.test");
    expect(await checkUsername("gone1name")).toMatchObject({ status: "taken" });
    expect(await checkUsername("gone_name")).toMatchObject({ status: "available" });
    expectFail(await signUp("one@example.test", "gone1name"), "CONFLICT");
    expectOk(await signUp("one@example.test", "gone_name"));
  });

  it("are found by their beginning for badges, with wildcards as plain characters", async () => {
    const mod = await globalModerator();
    for (const username of ["ali_kaya", "alixkaya"]) await makeUser({ username });
    const found = async (q: string) => expectOk(await findUsersForBadges(mod.id, q)).map((u) => u.username);

    expect(await found("ali")).toEqual(["ali_kaya", "alixkaya"]);
    expect(await found("u/ALI_")).toEqual(["ali_kaya"]);
    expect(await found("al%")).toEqual([]);
  });
});

describe("by: and in:", () => {
  const run = async (q: string) => {
    const result = expectOk(await search(parseSearchParams({ q }), { viewerId: null, ip: ip() }));
    if (result.type !== "posts") throw new Error(`expected posts, got ${result.type}`);
    return { operators: result.operators.map((o) => o.value), titles: result.items.map((p) => p.title) };
  };

  it("mean exactly that person and community", async () => {
    // The other one first, so it would also be found first.
    for (const name of ["alixkaya", "ali_kaya"]) {
      const user = await makeUser({ username: name });
      await makePost(user, await makeCommunity(user, `club_${name}`), `Robots by ${name}`);
    }
    expect(await run("robots by:ALI_KAYA")).toEqual({ operators: ["ali_kaya"], titles: ["Robots by ali_kaya"] });
    expect(await run("robots in:CLUB_ali_kaya")).toEqual({ operators: ["club_ali_kaya"], titles: ["Robots by ali_kaya"] });
    // Nobody has this one: it is searched as text.
    expect((await run("robots by:al__kaya")).operators).toEqual([]);
  });
});

describe("activity records and evidence", () => {
  /** An account with one activity record and one deleted file. */
  async function traced(id: string) {
    const record = await prisma.contentOrigin.create({ data: { action: "POST_CREATE", targetId: crypto.randomUUID(), userId: id, client: "WEB" } });
    const evidence = await prisma.mediaEvidence.create({
      data: { id: crypto.randomUUID(), userId: id, purpose: "AVATAR", access: "PUBLIC", location: "MEDIA", uploadedAt: new Date(), attachedAt: new Date() },
    });
    return { record: record.id, evidence: evidence.id };
  }

  async function find(modId: string, q: string) {
    const records = expectOk(await lookUpActivityRecords(modId, { q, reason: REASON }));
    const evidence = expectOk(await findMediaEvidence(modId, { q }));
    return {
      userId: records.userId,
      matched: records.matchedAccounts,
      records: records.records.map((r) => r.id).sort(),
      evidence: evidence.map((e) => e.id).sort(),
    };
  }

  it("belong to exactly the account searched for, live or deleted", async () => {
    const mod = await globalModerator();
    const live = await makeUser({ username: "a_b", email: "a_b@example.test" });
    const similar = await makeUser({ username: "axb", email: "a.b@example.test" });
    const gone = await deletedAccount("C_d", "c_d@example.test");
    const similarGone = await deletedAccount("cxd", "c.d@example.test");
    const mine = await traced(live.id);
    const theirs = await traced(gone.id);
    await traced(similar.id);
    await traced(similarGone.id);

    for (const q of ["u/A_B", "A_B@example.test"]) {
      expect(await find(mod.id, q), q).toEqual({ userId: live.id, matched: 1, records: [mine.record], evidence: [mine.evidence] });
    }
    for (const q of ["u/c_D", "C_D@example.test"]) {
      expect(await find(mod.id, q), q).toEqual({ userId: gone.id, matched: 1, records: [theirs.record], evidence: [theirs.evidence] });
    }
    // Only similar accounts exist for these.
    for (const q of ["u/ax_", "u/a%", "_.b@example.test", "c.__@example.test"]) {
      expect(await find(mod.id, q), q).toEqual({ userId: null, matched: 0, records: [], evidence: [] });
    }
  });

  it("say when a deleted account and a newer one match", async () => {
    const mod = await globalModerator();
    const before = await deletedAccount("before", "Same@example.test");
    const after = await makeUser({ username: "after", email: "same@example.test" });
    const rows = [await traced(before.id), await traced(after.id)];

    expect(await find(mod.id, "same@example.test")).toEqual({
      userId: null,
      matched: 2,
      records: rows.map((r) => r.record).sort(),
      evidence: rows.map((r) => r.evidence).sort(),
    });
    const csv = async (q: string) => expectOk(await exportActivityRecords(mod.id, { q, reason: REASON })).csv.split("\r\n");
    expect((await csv("same@example.test"))[1]).toBe(`# ${severalAccountsText(2)}`);
    expect((await csv("u/after")).join()).not.toContain(severalAccountsText(2));
    expect(expectOk(await lookUpActivityRecords(mod.id, { q: after.id, reason: REASON })).matchedAccounts).toBeNull();
  });
});

describe("the citext migration", () => {
  const sql = readFileSync(
    fileURLToPath(new URL("../../prisma/migrations/20270114090000_email_citext/migration.sql", import.meta.url)),
    "utf8"
  );

  /** Runs the migration on the two tables as they were, in a schema that is rolled back. */
  async function migrate(emails: string[]) {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query(`CREATE SCHEMA before_417; SET LOCAL search_path = before_417, public;
        CREATE TABLE "User" ("email" TEXT); CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
        CREATE TABLE "DeletedAccount" ("username" TEXT, "email" TEXT);`);
      await client.query(`INSERT INTO "User" SELECT unnest($1::text[]) UNION ALL SELECT NULL UNION ALL SELECT NULL`, [emails]);
      await client.query("SAVEPOINT ready");
      const error = await client.query(sql).then(() => null, (e: Error & { detail?: string }) => e);
      if (error) await client.query("ROLLBACK TO ready");
      const { rows } = await client.query<{ type: string }>(
        `SELECT udt_name AS type FROM information_schema.columns WHERE table_schema = 'before_417'`
      );
      return { error, types: [...new Set(rows.map((r) => r.type))] };
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      await client.end();
    }
  }

  it("changes the columns when every email is different", async () => {
    expect(await migrate(["ada@example.test", "a_a@example.test"])).toEqual({ error: null, types: ["citext"] });
  });

  it("changes nothing when emails differ only in capitals, and shows no address", async () => {
    const { error, types } = await migrate(["ada@example.test", "ADA@example.test", "bob@example.test"]);
    expect(types).toEqual(["text"]);
    expect(error!.message).toMatch(/^1 email\(s\) belong to more than one account/);
    expect(JSON.stringify([error, error!.message])).not.toMatch(/example\.test/i);
  });
});
