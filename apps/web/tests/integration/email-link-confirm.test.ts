import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashEmailToken, newEmailToken } from "@/lib/tokens";
import { changeIdentifier, staffVerifyIdentifier } from "@/lib/services/account-tokens";
import type { ServiceResult } from "@/lib/services/result";
import { createBadge } from "@/lib/services/badges";
import { checkEmailChange, confirmEmailChange, refuseEmailChange } from "@/lib/services/settings";
import { checkStaffVerification, confirmStaffVerification, refuseStaffVerification } from "@/lib/services/staff-verification";
import { expectFail, expectOk, makeGlobalModerator, makeUser } from "./factories";

/** The confirm step of emailed links (#393): the same rules for a contact address, a university address and a staff title. */

type Kind = "contact" | "membership" | "staff";

async function link(kind: Kind, userId: string) {
  let identifier: string;
  if (kind === "staff") {
    const mod = await makeUser();
    await makeGlobalModerator(mod);
    const { badgeId } = expectOk(
      await createBadge(mod.id, { name: "Professor", description: "Verified staff.", icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" })
    );
    identifier = staffVerifyIdentifier(userId, badgeId, "new@uni.edu.tr");
  } else identifier = changeIdentifier(kind, userId, "new@uni.edu.tr");
  const token = newEmailToken();
  await prisma.verificationToken.create({ data: { identifier, token: hashEmailToken(token), expires: new Date(Date.now() + 60_000) } });
  return token;
}

type Services = {
  check: typeof checkEmailChange;
  confirm: (userId: string, token: string) => Promise<ServiceResult<unknown>>;
  refuse: typeof refuseEmailChange;
};

const services = (kind: Kind): Services =>
  kind === "staff"
    ? { check: checkStaffVerification, confirm: confirmStaffVerification, refuse: refuseStaffVerification }
    : { check: checkEmailChange, confirm: confirmEmailChange, refuse: refuseEmailChange };

/** Everything a link could change on an account. */
const account = async (id: string) => ({
  ...(await prisma.user.findUniqueOrThrow({ where: { id }, select: { email: true, universityEmail: true, emailVerified: true } })),
  titles: await prisma.userBadge.count({ where: { userId: id } }),
});

beforeEach(() => {
  process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS = "uni.edu.tr";
});
afterEach(() => {
  delete process.env.UNIVERSITY_STAFF_EMAIL_DOMAINS;
});

describe.each(["contact", "membership", "staff"] as const)("a %s link", (kind) => {
  const { check, confirm, refuse } = services(kind);

  it("changes nothing when opened, however often and by whom", async () => {
    const [user, other] = [await makeUser(), await makeUser()];
    const token = await link(kind, user.id);
    const before = await account(user.id);
    for (const viewer of [null, null, other.id, user.id]) {
      const shown = expectOk(await check(token, viewer));
      expect(shown).toMatchObject({ kind, username: user.username, email: "new@uni.edu.tr", yours: viewer === user.id });
      // The page can be opened by a stranger: never the address the account has now.
      expect(JSON.stringify(shown)).not.toContain(before.email);
    }
    expect(await account(user.id)).toEqual(before);
    expectOk(await confirm(user.id, token));
    expect(await account(user.id)).not.toEqual(before);
    expectFail(await check(token, user.id), "NOT_FOUND");
  });

  it("refuses another account and still works for the one that asked", async () => {
    const [user, other] = [await makeUser(), await makeUser()];
    const token = await link(kind, user.id);
    const before = [await account(user.id), await account(other.id)];
    expectFail(await confirm(other.id, token), "FORBIDDEN");
    expect([await account(user.id), await account(other.id)]).toEqual(before);
    expectOk(await confirm(user.id, token));
  });

  it("can be refused with only the link, which ends the request and nothing else", async () => {
    const user = await makeUser();
    const token = await link(kind, user.id);
    const before = await account(user.id);
    expectOk(await refuse(token));
    expect(await account(user.id)).toEqual(before);
    expect(await prisma.verificationToken.count()).toBe(0);
    expectFail(await confirm(user.id, token), "NOT_FOUND");
    expectFail(await refuse(token), "NOT_FOUND");
  });

  it("works once when confirmed twice at the same time", async () => {
    const user = await makeUser();
    const token = await link(kind, user.id);
    const results = await Promise.all([confirm(user.id, token), confirm(user.id, token)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expectFail(results.find((r) => !r.ok)!, "NOT_FOUND");
  });
});
