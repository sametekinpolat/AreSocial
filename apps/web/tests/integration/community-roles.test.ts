import { describe, expect, it } from "vitest";
import type { RoleNotice } from "@aresocial/shared/moderation";
import { prisma } from "@/lib/prisma";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { restoreCommunity } from "@/lib/services/deleted-communities";
import { assignModerator, deleteCommunity, removeModerator, transferOwnership, updateModeratorPermissions } from "@/lib/services/moderation";
import { listNotifications } from "@/lib/services/notifications";
import { PASSWORD, makeAppUser } from "./api-helpers";
import { ALL_PERMISSIONS, NO_PERMISSIONS, expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";

/** People are told when their role in a community changes (#537). */

async function world() {
  const [owner, mod, member, globalMod] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  await prisma.notification.deleteMany();
  return { owner, mod, member, globalMod, community };
}

const roles = async (user: { id: string }) => (await listNotifications(user.id)).filter((n) => n.type === "COMMUNITY_ROLE");
async function expectOnly(user: { id: string }, community: { name: string }, change: RoleNotice["change"], page = "/moderation") {
  const all = await roles(user);
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({
    role: { change },
    communityName: community.name,
    href: `/communities/${community.name}${page}`,
    actorHandle: null,
    summary: "Your role in a community changed.",
  });
}
const deleteAccount = (user: { id: string; username: string | null }) =>
  requestAccountDeletion(user.id, { confirmUsername: user.username, password: PASSWORD });

describe("moderators", () => {
  it("are told when they're added and removed, but not when only their permissions change", async () => {
    const w = await world();
    expectOk(await assignModerator(w.owner.id, w.member.username!, w.community.id, NO_PERMISSIONS));
    await expectOnly(w.member, w.community, "MODERATOR_ADDED");

    await prisma.notification.deleteMany();
    expectOk(await assignModerator(w.owner.id, w.member.username!, w.community.id, ALL_PERMISSIONS));
    expectOk(await updateModeratorPermissions(w.owner.id, w.member.id, w.community.id, NO_PERMISSIONS));
    expect(await roles(w.member)).toEqual([]);

    expectOk(await removeModerator(w.owner.id, w.member.id, w.community.id));
    await expectOnly(w.member, w.community, "MODERATOR_REMOVED", "");
    expectFail(await removeModerator(w.owner.id, w.member.id, w.community.id), "NOT_FOUND");
    expect(await roles(w.member)).toHaveLength(1);
  });

  it("aren't told about removing themselves", async () => {
    const w = await world();
    await makeModerator(w.globalMod, w.community, ALL_PERMISSIONS);
    expectOk(await removeModerator(w.globalMod.id, w.globalMod.id, w.community.id));
    expect(await roles(w.globalMod)).toEqual([]);
  });
});

describe("a new owner is told", () => {
  it("after a transfer", async () => {
    const w = await world();
    expectOk(await transferOwnership(w.owner.id, w.community.id, w.member.username!));
    await expectOnly(w.member, w.community, "OWNER");
    expect(await roles(w.owner)).toEqual([]);
  });

  it("once, when two transfers happen at the same time", async () => {
    const w = await world();
    const both = await Promise.all([w.member, w.mod].map((to) => transferOwnership(w.owner.id, w.community.id, to.username!)));
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    const { ownerId } = await prisma.community.findUniqueOrThrow({ where: { id: w.community.id } });
    const told = await prisma.notification.findMany({ where: { type: "COMMUNITY_ROLE" } });
    expect(told.map((n) => n.userId)).toEqual([ownerId]);
  });

  it.each(["mod", "member"] as const)("when the owner deletes their account and a %s takes over", async (who) => {
    const w = await world();
    if (who === "member") {
      await prisma.communityModerator.deleteMany({ where: { userId: w.mod.id } });
      await prisma.communityMember.deleteMany({ where: { userId: w.mod.id } });
    }
    expectOk(await deleteAccount(w.owner));
    await expectOnly(w[who], w.community, "OWNER_LEFT");
  });

  it("when a deleted community comes back without its owner", async () => {
    const w = await world();
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expectOk(await deleteAccount(w.owner));
    expectOk(await restoreCommunity(w.globalMod.id, { communityId: w.community.id, reason: "The account was stolen" }));
    await expectOnly(w.mod, w.community, "OWNER_LEFT");
    // "Your community was deleted" is gone.
    expect(await listNotifications(w.mod.id)).toHaveLength(1);
  });
});
