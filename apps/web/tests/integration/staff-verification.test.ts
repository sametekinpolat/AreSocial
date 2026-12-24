import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { sendStaffVerificationEmail } from "@/lib/mail";
import { emailRateLimit } from "@/lib/rate-limit";
import { createBadge, revokeBadge, setBadgeActive } from "@/lib/services/badges";
import {
  cancelStaffVerification,
  changeStaffTitle,
  checkStaffVerification,
  confirmStaffVerification,
  getStaffVerificationState,
  requestStaffVerification,
} from "@/lib/services/staff-verification";
import { expectFail, expectOk, makeGlobalModerator, makeUser } from "./factories";

/** The raw token from the last staff verification email. */
function lastToken(): string {
  const calls = vi.mocked(sendStaffVerificationEmail).mock.calls;
  return calls[calls.length - 1][1];
}

async function setup() {
  const mod = await makeUser();
  await makeGlobalModerator(mod);
  const title = async (name: string) =>
    expectOk(
      await createBadge(mod.id, { name, description: `Verified staff: ${name}.`, icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
    ).badgeId;
  return { mod, lecturer: await title("Lecturer"), professor: await title("Professor") };
}

const held = (userId: string) => prisma.userBadge.findMany({ where: { userId }, include: { badge: true } });

describe("staff verification (#138)", () => {
  beforeEach(() => {
    process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
  });
  afterEach(() => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
  });

  it("is off without configured domains", async () => {
    delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
    const { lecturer } = await setup();
    const user = await makeUser();
    expectFail(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }), "FORBIDDEN");
    expect((await getStaffVerificationState(user.id)).enabled).toBe(false);
  });

  it("only accepts addresses on a staff domain, matched exactly", async () => {
    const { lecturer } = await setup();
    const user = await makeUser();
    for (const email of ["ada@ogr.uni.edu.tr", "ada@uni.edu.tr.evil.com", "ada@example.com"]) {
      expectFail(await requestStaffVerification(user.id, { badgeId: lecturer, email }), "INVALID");
    }
    expect(sendStaffVerificationEmail).not.toHaveBeenCalled();
  });

  it("grants at once when the verified account email is the staff address", async () => {
    const { lecturer } = await setup();
    const user = await makeUser({ email: "ada@uni.edu.tr" });
    const result = expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ADA@Uni.edu.tr" }));
    expect(result.granted).toBe(true);
    expect(sendStaffVerificationEmail).not.toHaveBeenCalled();
    expect(await held(user.id)).toMatchObject([{ badgeId: lecturer, source: "SELF_VERIFIED", verifiedEmail: "ada@uni.edu.tr", grantedById: null }]);
    expect(await prisma.modLog.findFirst({ where: { action: "ASSIGN_BADGE" } })).toMatchObject({
      moderatorId: user.id,
      targetUserId: user.id,
      details: { selfVerified: true },
    });
  });

  it("emails a link otherwise; only the latest link works, and it expires", async () => {
    const { lecturer, professor } = await setup();
    const user = await makeUser();
    expect(expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" })).granted).toBe(false);
    const first = lastToken();
    expect(vi.mocked(sendStaffVerificationEmail).mock.calls[0][0]).toBe("ada@uni.edu.tr");
    // The token is stored hashed.
    expect(await prisma.verificationToken.count({ where: { token: first } })).toBe(0);
    expect((await getStaffVerificationState(user.id)).pending).toMatchObject({ email: "ada@uni.edu.tr", badgeId: lecturer });
    expect(await held(user.id)).toHaveLength(0);

    // Rate limited: a second request in the same few minutes is refused.
    expectFail(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }), "RATE_LIMITED");

    // Once allowed again, a new request replaces the first link.
    await emailRateLimit.delete(`staff-verify:${user.id}`);
    expectOk(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }));
    expectFail(await confirmStaffVerification(user.id, first), "NOT_FOUND");
    expect(await held(user.id)).toHaveLength(0);
    await emailRateLimit.delete(`staff-verify:${user.id}`);
    expectOk(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }));
    const third = lastToken();
    // An expired link fails, however often it is opened.
    await prisma.verificationToken.updateMany({ data: { expires: new Date(Date.now() - 1000) } });
    expectFail(await confirmStaffVerification(user.id, third), "INVALID");
    expectFail(await checkStaffVerification(third, user.id), "INVALID");
    expect(await held(user.id)).toHaveLength(0);
  });

  it("says when the link can't be sent, and keeps only an earlier request (#404)", async () => {
    const { lecturer, professor } = await setup();
    const user = await makeUser();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failOnce = () => vi.mocked(sendStaffVerificationEmail).mockRejectedValueOnce(new Error("Email not sent (ECONNECTION)"));
    try {
      failOnce();
      expect(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" })).toMatchObject({
        code: "INTERNAL",
        error: "We couldn't send the email. Please try again in a few minutes.",
      });
      expect((await getStaffVerificationState(user.id)).pending).toBeNull();

      await emailRateLimit.delete(`staff-verify:${user.id}`);
      expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }));
      const earlier = lastToken();
      await emailRateLimit.delete(`staff-verify:${user.id}`);
      failOnce();
      expectFail(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }), "INTERNAL");
      expect((await getStaffVerificationState(user.id)).pending).toMatchObject({ badgeId: lecturer });
      expect(expectOk(await confirmStaffVerification(user.id, earlier)).title).toBe("Lecturer");
    } finally {
      log.mockRestore();
    }
  });

  it("grants the chosen title when the link is confirmed", async () => {
    const { professor } = await setup();
    const user = await makeUser();
    expectOk(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }));
    expect(expectOk(await confirmStaffVerification(user.id, lastToken())).title).toBe("Professor");
    expect(await held(user.id)).toMatchObject([{ badgeId: professor, source: "SELF_VERIFIED", verifiedEmail: "ada@uni.edu.tr" }]);
    expectFail(await confirmStaffVerification(user.id, lastToken()), "NOT_FOUND");
    expect((await getStaffVerificationState(user.id)).current).toMatchObject({ name: "Professor", selfVerified: true });
  });

  it("lets one staff email verify only one account, without naming it", async () => {
    const { lecturer } = await setup();
    const first = await makeUser({ email: "ada@uni.edu.tr" });
    expectOk(await requestStaffVerification(first.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }));

    const second = await makeUser();
    const refused = await requestStaffVerification(second.id, { badgeId: lecturer, email: "ada@uni.edu.tr" });
    expectFail(refused, "CONFLICT");
    expect(!refused.ok && refused.error).not.toContain(first.username!);
    expect(sendStaffVerificationEmail).not.toHaveBeenCalled();

    // A link sent before the address was taken is refused when confirmed.
    const third = await makeUser();
    expectOk(await requestStaffVerification(third.id, { badgeId: lecturer, email: "grace@uni.edu.tr" }));
    const token = lastToken();
    const fourth = await makeUser({ email: "grace@uni.edu.tr" });
    expectOk(await requestStaffVerification(fourth.id, { badgeId: lecturer, email: "grace@uni.edu.tr" }));
    expectFail(await confirmStaffVerification(third.id, token), "CONFLICT");
    expect(await held(third.id)).toHaveLength(0);
  });

  it("refuses a revoked staff email; a moderator has to re-assign", async () => {
    const { mod, lecturer } = await setup();
    const user = await makeUser({ email: "ada@uni.edu.tr" });
    expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }));
    expectOk(await revokeBadge(mod.id, { badgeId: lecturer, userId: user.id, reason: "Left." }));

    expectFail(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }), "CONFLICT");
    const other = await makeUser();
    expectFail(await requestStaffVerification(other.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }), "CONFLICT");
    expect(await prisma.userBadge.count()).toBe(0);
  });

  it("refuses retired titles, and links whose title was retired since", async () => {
    const { mod, lecturer, professor } = await setup();
    const user = await makeUser();
    expectOk(await setBadgeActive(mod.id, lecturer, false));
    expectFail(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }), "NOT_FOUND");

    expectOk(await requestStaffVerification(user.id, { badgeId: professor, email: "ada@uni.edu.tr" }));
    expectOk(await setBadgeActive(mod.id, professor, false));
    expectFail(await checkStaffVerification(lastToken(), user.id), "NOT_FOUND");
    expectFail(await confirmStaffVerification(user.id, lastToken()), "NOT_FOUND");
  });

  it("cancels a pending request", async () => {
    const { lecturer } = await setup();
    const user = await makeUser();
    expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }));
    expectOk(await cancelStaffVerification(user.id));
    expect((await getStaffVerificationState(user.id)).pending).toBeNull();
    expectFail(await confirmStaffVerification(user.id, lastToken()), "NOT_FOUND");
  });

  it("lets verified staff change title without verifying again, logged; moderator-given titles can't", async () => {
    const { mod, lecturer, professor } = await setup();
    const user = await makeUser({ email: "ada@uni.edu.tr" });
    expectFail(await changeStaffTitle(user.id, { badgeId: professor }), "FORBIDDEN");
    expectOk(await requestStaffVerification(user.id, { badgeId: lecturer, email: "ada@uni.edu.tr" }));

    expectOk(await changeStaffTitle(user.id, { badgeId: professor }));
    expect(await held(user.id)).toMatchObject([{ badgeId: professor, verifiedEmail: "ada@uni.edu.tr", source: "SELF_VERIFIED" }]);
    expect(await prisma.modLog.findFirst({ where: { action: "UPDATE_BADGE", moderatorId: user.id } })).toMatchObject({
      targetUserId: user.id,
      details: { change: "title", replaced: "Lecturer", badgeName: "Professor" },
    });

    const other = await makeUser();
    const { assignBadge } = await import("@/lib/services/badges");
    expectOk(await assignBadge(mod.id, { badgeId: lecturer, userId: other.id }));
    expectFail(await changeStaffTitle(other.id, { badgeId: professor }), "FORBIDDEN");
  });
});
