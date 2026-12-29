import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  assignBadge,
  createBadge,
  deleteBadge,
  getProfileBadges,
  listBadges,
  revokeBadge,
  setBadgeActive,
  updateBadge,
} from "@/lib/services/badges";
import { getPost } from "@/lib/services/posts";
import { listNotifications } from "@/lib/services/notifications";
import { expectFail, expectOk, makeCommunity, makeGlobalModerator, makePost, makeUser } from "./factories";

async function setup() {
  const mod = await makeUser();
  await makeGlobalModerator(mod);
  const staff = (name: string) =>
    createBadge(mod.id, { name, description: `Verified staff: ${name}.`, icon: "graduation-cap", color: "tint", category: "UNIVERSITY_STAFF" });
  return { mod, staff };
}

const logs = (action: string) => prisma.modLog.findMany({ where: { action: action as never }, orderBy: { createdAt: "asc" } });

describe("badges (#138)", () => {
  it("rejects anyone who isn't a global moderator, on every action", async () => {
    const { mod, staff } = await setup();
    const { badgeId } = expectOk(await staff("Lecturer"));
    const user = await makeUser();
    const input = { name: "X", description: "Y", icon: "star", color: "tint", category: "PLATFORM_TEAM" };

    expectFail(await createBadge(user.id, input), "FORBIDDEN");
    expectFail(await updateBadge(user.id, { badgeId, ...input }), "FORBIDDEN");
    expectFail(await setBadgeActive(user.id, badgeId, false), "FORBIDDEN");
    expectFail(await deleteBadge(user.id, badgeId), "FORBIDDEN");
    expectFail(await assignBadge(user.id, { badgeId, userId: user.id }), "FORBIDDEN");
    expectFail(await revokeBadge(user.id, { badgeId, userId: mod.id, reason: "no" }), "FORBIDDEN");
    expectFail(await listBadges(user.id), "FORBIDDEN");
    expect(await prisma.userBadge.count()).toBe(0);
  });

  it("creates and edits badges, never changing the category, and logs each change", async () => {
    const { mod, staff } = await setup();
    const { badgeId } = expectOk(await staff("Lecturer"));
    expectOk(
      await updateBadge(mod.id, { badgeId, name: "Senior Lecturer", description: "New.", icon: "book-open", color: "event", sortOrder: 5, category: "PLATFORM_TEAM" })
    );
    const badge = await prisma.badge.findUniqueOrThrow({ where: { id: badgeId } });
    expect(badge).toMatchObject({ name: "Senior Lecturer", icon: "book-open", color: "event", sortOrder: 5, category: "UNIVERSITY_STAFF", slug: "lecturer" });

    expect((await logs("CREATE_BADGE"))[0]).toMatchObject({ moderatorId: mod.id, communityId: null, details: { badgeId, badgeName: "Lecturer" } });
    expect((await logs("UPDATE_BADGE"))[0]).toMatchObject({ details: { badgeId, badgeName: "Senior Lecturer", previousName: "Lecturer" } });
    // A second badge with the same name gets its own slug.
    const { badgeId: second } = expectOk(await staff("Lecturer"));
    expect((await prisma.badge.findUniqueOrThrow({ where: { id: second } })).slug).toBe("lecturer-2");
  });

  it("keeps Turkish letters readable in a new badge's slug (#494)", async () => {
    const { staff } = await setup();
    const { badgeId } = expectOk(await staff("Öğretim Görevlisi Yardımcısı"));
    expect((await prisma.badge.findUniqueOrThrow({ where: { id: badgeId } })).slug).toBe("ogretim-gorevlisi-yardimcisi");
  });

  it("deletes only unused, non-system badges; otherwise only retiring is offered", async () => {
    const { mod, staff } = await setup();
    const { badgeId: unused } = expectOk(await staff("Visiting"));
    const { badgeId: held } = expectOk(await staff("Lecturer"));
    const system = await prisma.badge.create({
      data: { slug: "professor", name: "Professor", description: "x", icon: "star", color: "tint", category: "UNIVERSITY_STAFF", isSystem: true },
    });
    const user = await makeUser();
    expectOk(await assignBadge(mod.id, { badgeId: held, userId: user.id }));

    const listed = expectOk(await listBadges(mod.id));
    expect(Object.fromEntries(listed.map((b) => [b.name, [b.holders, b.canDelete]]))).toEqual({
      Visiting: [0, true],
      Lecturer: [1, false],
      Professor: [0, false],
    });

    expectFail(await deleteBadge(mod.id, held), "CONFLICT");
    expectFail(await deleteBadge(mod.id, system.id), "CONFLICT");
    expectOk(await deleteBadge(mod.id, unused));
    expect(await prisma.badge.count({ where: { id: unused } })).toBe(0);
    expect(await logs("DELETE_BADGE")).toHaveLength(1);
  });

  it("retires a badge: holders keep it, nobody new can get it, and it can come back", async () => {
    const { mod, staff } = await setup();
    const { badgeId } = expectOk(await staff("Lecturer"));
    const [holder, other] = [await makeUser(), await makeUser()];
    expectOk(await assignBadge(mod.id, { badgeId, userId: holder.id }));

    expectOk(await setBadgeActive(mod.id, badgeId, false));
    expectFail(await assignBadge(mod.id, { badgeId, userId: other.id }), "CONFLICT");
    expect((await getProfileBadges(holder.id)).map((b) => b.name)).toEqual(["Lecturer"]);

    expectOk(await setBadgeActive(mod.id, badgeId, true));
    expectOk(await assignBadge(mod.id, { badgeId, userId: other.id }));
  });

  it("replaces a staff title instead of adding a second, and keeps team badges alongside", async () => {
    const { mod, staff } = await setup();
    const { badgeId: lecturer } = expectOk(await staff("Lecturer"));
    const { badgeId: professor } = expectOk(await staff("Professor"));
    const { badgeId: team } = expectOk(
      await createBadge(mod.id, { name: "AreSocial Team", description: "Team.", icon: "sparkles", color: "event", category: "PLATFORM_TEAM" })
    );
    const user = await makeUser();

    expectOk(await assignBadge(mod.id, { badgeId: lecturer, userId: user.id }));
    expectOk(await assignBadge(mod.id, { badgeId: team, userId: user.id }));
    expectOk(await assignBadge(mod.id, { badgeId: professor, userId: user.id }));

    const held = await prisma.userBadge.findMany({ where: { userId: user.id }, select: { badge: { select: { name: true } } } });
    expect(held.map((h) => h.badge.name).sort()).toEqual(["AreSocial Team", "Professor"]);
    expect((await logs("ASSIGN_BADGE")).at(-1)).toMatchObject({ targetUserId: user.id, details: { badgeName: "Professor", replaced: "Lecturer" } });
  });

  it("shows the staff title next to the author's name, and every badge on the profile in order", async () => {
    const { mod, staff } = await setup();
    const { badgeId } = expectOk(await staff("Lecturer"));
    const { badgeId: team } = expectOk(
      await createBadge(mod.id, { name: "AreSocial Team", description: "Team.", icon: "sparkles", color: "event", category: "PLATFORM_TEAM" })
    );
    const author = await makeUser();
    const community = await makeCommunity(author);
    const post = await makePost(author, community);

    expect((await getPost(post.id, null))?.authorBadge).toBeNull();
    expectOk(await assignBadge(mod.id, { badgeId: team, userId: author.id }));
    // Team badges never show next to a name.
    expect((await getPost(post.id, null))?.authorBadge).toBeNull();
    expectOk(await assignBadge(mod.id, { badgeId, userId: author.id }));
    expect((await getPost(post.id, null))?.authorBadge).toMatchObject({ name: "Lecturer", category: "UNIVERSITY_STAFF" });

    await makeGlobalModerator(author);
    expect((await getProfileBadges(author.id)).map((b) => b.name)).toEqual(["Lecturer", "Global moderator", "AreSocial Team"]);
  });

  it("revokes with a reason: the user is told, it's logged, and a verified staff email is barred", async () => {
    const { mod, staff } = await setup();
    const { badgeId } = expectOk(await staff("Lecturer"));
    const user = await makeUser();
    await prisma.userBadge.create({ data: { userId: user.id, badgeId, source: "SELF_VERIFIED", verifiedEmail: "ada@uni.edu.tr" } });

    expectFail(await revokeBadge(mod.id, { badgeId, userId: user.id, reason: " " }), "INVALID");
    expectOk(await revokeBadge(mod.id, { badgeId, userId: user.id, reason: "Left the university." }));

    expect(await prisma.userBadge.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.revokedStaffEmail.findUnique({ where: { email: "ada@uni.edu.tr" } })).toMatchObject({ revokedById: mod.id });
    const [n] = await listNotifications(user.id);
    expect(n).toMatchObject({ type: "BADGE_REVOKED", badgeName: "Lecturer", note: "Left the university.", actorHandle: null });
    expect((await logs("REVOKE_BADGE"))[0]).toMatchObject({ targetUserId: user.id, details: { reason: "Left the university." } });
    expectFail(await revokeBadge(mod.id, { badgeId, userId: user.id, reason: "Again" }), "NOT_FOUND");
  });
});
