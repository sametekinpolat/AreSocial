import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendNewSignInEmail, sendPasswordResetEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { hashEmailToken, newEmailToken } from "@/lib/tokens";
import { changeIdentifier, resetIdentifier, staffVerifyIdentifier } from "@/lib/services/account-tokens";
import { createBadge } from "@/lib/services/badges";
import { confirmNotMe } from "@/lib/services/not-me";
import { checkPasswordResetToken, resetPassword } from "@/lib/services/password-reset";
import { checkSessionToken } from "@/lib/services/session-version";
import { changePassword, confirmEmailChange, getAccountSettings, requestEmailChange } from "@/lib/services/settings";
import { confirmStaffVerification, getStaffVerificationState } from "@/lib/services/staff-verification";
import { expectFail, expectOk, makeGlobalModerator, makeUser } from "./factories";

/** Securing an account cancels its pending emailed links (#395). */

const OLD = "old-Password-for-tests-1";
const STRONG = "correct-Horse-battery-staple-91";
const NOTICE = /Your pending email change was cancelled\./;
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
let ipSeq = 0;
const ip = () => `10.95.0.${(ipSeq++ % 250) + 1}`;

type User = Awaited<ReturnType<typeof makeUser>>;

/** Stores a link the way the services do, without their email limits; returns its raw token. */
async function link(identifier: string, ttl = 60_000) {
  const token = newEmailToken();
  await prisma.verificationToken.create({ data: { identifier, token: hashEmailToken(token), expires: new Date(Date.now() + ttl) } });
  return token;
}

const makePasswordUser = async () => makeUser({ passwordHash: await bcrypt.hash(OLD, 4) });

async function staffTitle() {
  const mod = await makeUser();
  await makeGlobalModerator(mod);
  return expectOk(
    await createBadge(mod.id, { name: "Lecturer", description: "Verified staff.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
  ).badgeId;
}

/** One pending link of every kind. */
async function pendingLinks(user: User, badgeId: string) {
  return {
    contact: await link(changeIdentifier("contact", user.id, `contact-${user.id}@example.com`)),
    membership: await link(changeIdentifier("membership", user.id, `member-${user.id}@example.test`)),
    staff: await link(staffVerifyIdentifier(user.id, badgeId, `staff-${user.id}@uni.edu.tr`)),
    reset: await link(resetIdentifier(user.id)),
  };
}

const change = (userId: string, currentPassword = OLD, password = STRONG) =>
  changePassword(userId, { currentPassword, password, confirm: password });

async function notMe(user: User) {
  await checkSessionToken({ id: user.id }, { signedIn: true, trigger: "signIn", client: { ip: "89.160.20.112", userAgent: CHROME } });
  const alert = vi.mocked(sendNewSignInEmail).mock.lastCall![1];
  return confirmNotMe(alert.notMeToken, ip());
}

const reset = (token: string, password = STRONG) => resetPassword(token, { password, confirm: password });

beforeEach(() => {
  process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
});
afterEach(() => {
  delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
});

describe("securing an account", () => {
  it.each([
    ["a password reset", (_: User, resetToken: string) => reset(resetToken)],
    ["a password change", (user: User) => change(user.id)],
    ['"This wasn\'t me"', (user: User) => notMe(user)],
  ])("%s cancels every pending link of that account only", async (_name, secure) => {
    const badgeId = await staffTitle();
    const [user, other] = [await makePasswordUser(), await makePasswordUser()];
    const mine = await pendingLinks(user, badgeId);
    const theirs = await pendingLinks(other, badgeId);
    const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    expect(await secure(user, mine.reset)).toMatchObject({ ok: true });

    expect(await getAccountSettings(user.id)).toMatchObject({ pendingEmail: null, pendingUniversityEmail: null });
    expect((await getStaffVerificationState(user.id)).pending).toBeNull();
    expectFail(await confirmEmailChange(user.id, mine.contact), "NOT_FOUND");
    expectFail(await confirmEmailChange(user.id, mine.membership), "NOT_FOUND");
    expectFail(await confirmStaffVerification(user.id, mine.staff), "NOT_FOUND");
    expectFail(await checkPasswordResetToken(mine.reset), "NOT_FOUND");
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after).toMatchObject({ email: before.email, universityEmail: before.universityEmail });
    expect(await prisma.userBadge.count({ where: { userId: user.id } })).toBe(0);

    expectOk(await checkPasswordResetToken(theirs.reset));
    expectOk(await confirmEmailChange(other.id, theirs.contact));
    expectOk(await confirmEmailChange(other.id, theirs.membership));
    expectOk(await confirmStaffVerification(other.id, theirs.staff));
  });

  it("\"This wasn't me\" sends a new reset link that works", async () => {
    const user = await makePasswordUser();
    const old = await link(resetIdentifier(user.id));
    expectOk(await notMe(user));
    const fresh = vi.mocked(sendPasswordResetEmail).mock.lastCall![1];
    expectFail(await reset(old), "NOT_FOUND");
    expectOk(await reset(fresh));
  });

  it("says so only when an address change was still waiting", async () => {
    const user = await makePasswordUser();
    expect((await change(user.id)) as { message: string }).toMatchObject({ message: "Password changed. Other devices were signed out." });

    await link(changeIdentifier("contact", user.id, "late@example.com"), -1000);
    const again = await change(user.id, STRONG, `${STRONG}-2`);
    expect(again).toMatchObject({ ok: true, message: expect.not.stringMatching(NOTICE) });

    await link(changeIdentifier("membership", user.id, "m@example.test"));
    expect(await change(user.id, `${STRONG}-2`, `${STRONG}-3`)).toMatchObject({ ok: true, message: expect.stringMatching(NOTICE) });

    await link(changeIdentifier("contact", user.id, "c@example.com"));
    expect(await reset(await link(resetIdentifier(user.id)))).toMatchObject({ ok: true, message: expect.stringMatching(NOTICE) });
    expect(await reset(await link(resetIdentifier(user.id)))).toMatchObject({ ok: true, message: expect.not.stringMatching(NOTICE) });
  });

  it("cancels nothing when it fails, and a later request works", async () => {
    const user = await makePasswordUser();
    const contact = changeIdentifier("contact", user.id, "first@example.com");
    await link(contact);
    const resetToken = await link(resetIdentifier(user.id));

    expectFail(await change(user.id, "wrong-password"), "INVALID");
    expectFail(await change(user.id, OLD, "password123"), "INVALID");
    expectFail(await reset(resetToken, "password123"), "INVALID");
    expect(await prisma.verificationToken.count({ where: { identifier: { in: [contact, resetIdentifier(user.id)] } } })).toBe(2);

    expectOk(await reset(resetToken));
    expectOk(await requestEmailChange(user.id, { email: "second@example.com", password: STRONG }));
    expect((await getAccountSettings(user.id))?.pendingEmail).toBe("second@example.com");
  });
});

describe("a link opened while the account is being secured", () => {
  /**
   * Holds the account's row until `a` and then `b` have passed their first
   * checks and wait for it, then lets go. The first in the queue normally
   * wins, but either may, and both must answer cleanly.
   */
  async function race<A, B>(userId: string, a: () => Promise<A>, b: () => Promise<B>) {
    // Not through the transaction: it would keep seeing its first answer.
    const queued = (count: number) =>
      vi.waitFor(
        async () => {
          const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
            SELECT count(*)::int AS waiting FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          expect(waiting).toBe(count);
        },
        { timeout: 10_000, interval: 20 }
      );
    let running!: Promise<[A, B]>;
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
        const first = a();
        await queued(1);
        running = Promise.all([first, b()]);
        await queued(2);
      },
      { timeout: 25_000 }
    );
    return running;
  }

  it.each(["contact", "membership"] as const)("a %s link and a reset don't collide", async (kind) => {
    for (const linkFirst of [true, false]) {
      const user = await makePasswordUser();
      const email = `race-${kind}-${linkFirst}@example.test`;
      const token = await link(changeIdentifier(kind, user.id, email));
      const resetToken = await link(resetIdentifier(user.id));
      const open = () => confirmEmailChange(user.id, token);
      const secure = () => reset(resetToken);
      const results = linkFirst ? await race(user.id, open, secure) : (await race(user.id, secure, open)).reverse();
      const [opened, secured] = results as [Awaited<ReturnType<typeof open>>, Awaited<ReturnType<typeof secure>>];

      // A contact change that wins ends the reset links sent to the old address (#394).
      if (kind === "contact" && opened.ok) expectFail(secured, "NOT_FOUND");
      else expectOk(secured);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const applied = (kind === "contact" ? row.email : row.universityEmail) === email;
      if (opened.ok) expect(applied).toBe(true);
      else {
        expectFail(opened, "NOT_FOUND");
        expect(applied).toBe(false);
      }
    }
  });

  it("a password change and a reset don't deadlock", async () => {
    for (const changeFirst of [true, false]) {
      const user = await makePasswordUser();
      await link(changeIdentifier("contact", user.id, `x-${changeFirst}@example.com`));
      const resetToken = await link(resetIdentifier(user.id));
      const update = () => change(user.id);
      const secure = () => reset(resetToken);
      const results = changeFirst ? await race(user.id, update, secure) : (await race(user.id, secure, update)).reverse();
      const [changed, secured] = results as [Awaited<ReturnType<typeof update>>, Awaited<ReturnType<typeof secure>>];

      // Exactly one wins. A change cancels the reset link; after a reset, the password given is no longer the current one (#396).
      if (changed.ok) expectFail(secured, "NOT_FOUND");
      else {
        expect(changed).toMatchObject({ code: "INVALID", error: "Your current password is incorrect." });
        expectOk(secured);
      }
    }
  });

  it("a staff link cancelled after it was looked up grants nothing", async () => {
    const badgeId = await staffTitle();
    const user = await makePasswordUser();
    const token = await link(staffVerifyIdentifier(user.id, badgeId, "ada@uni.edu.tr"));
    const find = prisma.verificationToken.findUnique.bind(prisma.verificationToken);
    const spy = vi.spyOn(prisma.verificationToken, "findUnique").mockImplementationOnce((async (args: Parameters<typeof find>[0]) => {
      const row = await find(args);
      expectOk(await change(user.id));
      return row;
    }) as never);
    try {
      expectFail(await confirmStaffVerification(user.id, token), "NOT_FOUND");
    } finally {
      spy.mockRestore();
    }
    expect(await prisma.userBadge.count({ where: { userId: user.id } })).toBe(0);
  });
});
