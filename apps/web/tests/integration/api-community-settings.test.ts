import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getModerationContext } from "@/lib/moderation/permissions";
import { getModerationPanel } from "@/lib/services/moderation";
import { DELETE as deleteRoute } from "@/app/api/v1/communities/[name]/route";
import { GET as settingsRoute } from "@/app/api/v1/communities/[name]/settings/route";
import { POST as addRuleRoute } from "@/app/api/v1/communities/[name]/rules/route";
import { DELETE as deleteRuleRoute, PATCH as editRuleRoute } from "@/app/api/v1/communities/[name]/rules/[id]/route";
import { PUT as orderRoute } from "@/app/api/v1/communities/[name]/rules/order/route";
import { POST as addModRoute } from "@/app/api/v1/communities/[name]/moderators/route";
import { DELETE as removeModRoute, PATCH as permsRoute } from "@/app/api/v1/communities/[name]/moderators/[userId]/route";
import { PUT as statusRoute } from "@/app/api/v1/communities/[name]/status/route";
import { POST as transferRoute } from "@/app/api/v1/communities/[name]/transfer/route";
import type { CommunitySettingsResponse, MessageResponse } from "@aresocial/shared/api";
import { join, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";
import { ctx, errorCode, json, makeAppUser, patchJson, postJson, putJson, request, tokenFor } from "./api-helpers";

/**
 * Community settings in the app (#271): rules, the moderator team and the
 * community's status, through the web's services and permission checks.
 */

async function setup() {
  const owner = await makeAppUser();
  const member = await makeAppUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  return { owner, member, community, ownerToken: await tokenFor(owner) };
}

const base = (name: string) => `/api/v1/communities/${name}`;
const settings = (name: string, token?: string) => settingsRoute(request(`${base(name)}/settings`, { token }), ctx({ name }));
const addRule = (name: string, body: unknown, token?: string) => addRuleRoute(postJson(`${base(name)}/rules`, body, { token }), ctx({ name }));
const editRule = (name: string, id: string, body: unknown, token?: string) =>
  editRuleRoute(patchJson(`${base(name)}/rules/${id}`, body, { token }), ctx({ name, id }));
const deleteRule = (name: string, id: string, token?: string) =>
  deleteRuleRoute(request(`${base(name)}/rules/${id}`, { token }, { method: "DELETE" }), ctx({ name, id }));
const order = (name: string, ids: string[], token?: string) => orderRoute(putJson(`${base(name)}/rules/order`, { ids }, { token }), ctx({ name }));
const addMod = (name: string, body: unknown, token?: string) => addModRoute(postJson(`${base(name)}/moderators`, body, { token }), ctx({ name }));
const setPerms = (name: string, userId: string, permissions: unknown, token?: string) =>
  permsRoute(patchJson(`${base(name)}/moderators/${userId}`, { permissions }, { token }), ctx({ name, userId }));
const removeMod = (name: string, userId: string, token?: string) =>
  removeModRoute(request(`${base(name)}/moderators/${userId}`, { token }, { method: "DELETE" }), ctx({ name, userId }));
const setStatus = (name: string, body: unknown, token?: string) => statusRoute(putJson(`${base(name)}/status`, body, { token }), ctx({ name }));
const transfer = (name: string, username: string, token?: string) =>
  transferRoute(postJson(`${base(name)}/transfer`, { username }, { token }), ctx({ name }));
const remove = (name: string, confirmName: string, token?: string) =>
  deleteRoute(request(base(name), { token }, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmName }) }), ctx({ name }));

const POSTS_ONLY = { canManagePosts: true, canRestrictUsers: false, canManageSettings: false };
const rulesOf = async (communityId: string) =>
  prisma.communityRule.findMany({ where: { communityId }, orderBy: { displayOrder: "asc" }, select: { id: true, title: true, description: true } });

describe("GET /api/v1/communities/{name}/settings", () => {
  it("gives the owner the rules, the team and every permission", async () => {
    const { owner, community, ownerToken } = await setup();
    await prisma.communityRule.create({ data: { communityId: community.id, title: "Be kind", displayOrder: 0 } });
    const data = await json<CommunitySettingsResponse>(await settings(community.name, ownerToken), 200);
    expect(data.permissions).toEqual({ isGlobalModerator: false, isCommunityOwner: true, canManageSettings: true, canGovernCommunity: true, canReopen: true });
    expect(data.rules).toEqual([expect.objectContaining({ title: "Be kind", description: null, displayOrder: 0 })]);
    expect(data.moderators).toEqual([
      { userId: owner.id, username: owner.username, image: null, isOwner: true, isLeaving: false, canManagePosts: true, canRestrictUsers: true, canManageSettings: true },
    ]);
  });

  it("marks a moderator whose account is being deleted, without the date (#409)", async () => {
    const { community, owner, ownerToken } = await setup();
    const leaving = await makeAppUser();
    await makeModerator(leaving, community);
    await prisma.user.update({ where: { id: leaving.id }, data: { deletionScheduledAt: new Date(Date.now() + 86_400_000) } });

    const data = await json<CommunitySettingsResponse>(await settings(community.name, ownerToken), 200);
    expect(data.moderators.map((m) => [m.userId, m.isLeaving])).toEqual([[owner.id, false], [leaving.id, true]]);
    expect(JSON.stringify(data)).not.toContain("deletionScheduledAt");

    // The web's panel shows the same.
    const { moderators } = await getModerationPanel(community.id, await getModerationContext(owner.id, community.id));
    expect(moderators.find((m) => m.userId === leaving.id)).toMatchObject({ isLeaving: true });
    expect(moderators.find((m) => m.userId === owner.id)).toMatchObject({ isLeaving: false });
    expect(JSON.stringify(moderators)).not.toContain("deletionScheduledAt");
  });

  it("hides the team from moderators who can't manage it, and refuses members", async () => {
    const { member, community } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, { canManageSettings: true });
    const data = await json<CommunitySettingsResponse>(await settings(community.name, await tokenFor(mod)), 200);
    expect(data.permissions).toMatchObject({ canManageSettings: true, canGovernCommunity: false });
    expect(data.moderators).toEqual([]);
    expect(await errorCode(await settings(community.name, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await settings("nope_nope", await tokenFor(member)), 404)).toBe("NOT_FOUND");
  });
});

describe("rules", () => {
  it("adds, edits, reorders and deletes rules, logging the changes", async () => {
    const { owner, community, ownerToken } = await setup();
    await json<MessageResponse>(await addRule(community.name, { title: " Be kind ", description: "No insults." }, ownerToken), 201);
    await json<MessageResponse>(await addRule(community.name, { title: "No spam" }, ownerToken), 201);
    let rules = await rulesOf(community.id);
    expect(rules.map((r) => r.title)).toEqual(["Be kind", "No spam"]);

    await json<MessageResponse>(await editRule(community.name, rules[1]!.id, { title: "No spam or ads", description: "Ask first." }, ownerToken), 200);
    await json<MessageResponse>(await order(community.name, [rules[1]!.id, rules[0]!.id], ownerToken), 200);
    rules = await rulesOf(community.id);
    expect(rules).toEqual([
      expect.objectContaining({ title: "No spam or ads", description: "Ask first." }),
      expect.objectContaining({ title: "Be kind", description: "No insults." }),
    ]);

    // An order from before the second rule was added (#381).
    expect(await errorCode(await order(community.name, [rules[1]!.id], ownerToken), 409)).toBe("CONFLICT");
    expect(await rulesOf(community.id)).toEqual(rules);

    await json<MessageResponse>(await deleteRule(community.name, rules[0]!.id, ownerToken), 200);
    expect((await rulesOf(community.id)).map((r) => r.title)).toEqual(["Be kind"]);
    expect(await prisma.modLog.count({ where: { communityId: community.id, moderatorId: owner.id, action: "UPDATE_SETTINGS" } })).toBe(2);
  });

  it("refuses moderators without 'edit rules', bad input and rules of another community", async () => {
    const { owner, community, ownerToken } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, POSTS_ONLY);
    const modToken = await tokenFor(mod);
    expect(await errorCode(await addRule(community.name, { title: "Mine" }, modToken), 403)).toBe("FORBIDDEN");
    expect(await errorCode(await addRule(community.name, { title: "  " }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await addRule(community.name, { title: "x".repeat(101) }, ownerToken), 400)).toBe("INVALID");

    const other = await makeCommunity(owner);
    const foreign = await prisma.communityRule.create({ data: { communityId: other.id, title: "Theirs", displayOrder: 0 } });
    expect(await errorCode(await editRule(community.name, foreign.id, { title: "Ours" }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await deleteRule(community.name, foreign.id, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await editRule(community.name, foreign.id, { title: "Ours" }, modToken), 403)).toBe("FORBIDDEN");
    expect((await prisma.communityRule.findUniqueOrThrow({ where: { id: foreign.id } })).title).toBe("Theirs");
  });
});

describe("moderator team", () => {
  it("adds a member, changes their permissions and removes them", async () => {
    const { member, community, ownerToken } = await setup();
    await json<MessageResponse>(await addMod(community.name, { username: member.username, permissions: POSTS_ONLY }, ownerToken), 201);
    expect(await prisma.communityModerator.findFirstOrThrow({ where: { userId: member.id, communityId: community.id } })).toMatchObject(POSTS_ONLY);

    await json<MessageResponse>(await setPerms(community.name, member.id, { ...POSTS_ONLY, canRestrictUsers: true }, ownerToken), 200);
    const data = await json<CommunitySettingsResponse>(await settings(community.name, ownerToken), 200);
    expect(data.moderators.find((m) => m.userId === member.id)).toMatchObject({ isOwner: false, canRestrictUsers: true, canManageSettings: false });

    // One permission leaves the others as they are; app builds before #367 send all three, as above.
    await json<MessageResponse>(await setPerms(community.name, member.id, { canManageSettings: true }, ownerToken), 200);
    expect(await prisma.communityModerator.findFirstOrThrow({ where: { userId: member.id, communityId: community.id } })).toMatchObject({
      canManagePosts: true,
      canRestrictUsers: true,
      canManageSettings: true,
    });
    expect(await errorCode(await setPerms(community.name, member.id, {}, ownerToken), 400)).toBe("INVALID");

    await json<MessageResponse>(await removeMod(community.name, member.id, ownerToken), 200);
    expect(await prisma.communityModerator.count({ where: { userId: member.id, communityId: community.id } })).toBe(0);
  });

  it("needs the owner or a global moderator, a member to add, and keeps the owner", async () => {
    const { owner, member, community, ownerToken } = await setup();
    const mod = await makeAppUser();
    await makeModerator(mod, community, { canManageSettings: true, canManagePosts: true, canRestrictUsers: true });
    expect(await errorCode(await addMod(community.name, { username: member.username, permissions: POSTS_ONLY }, await tokenFor(mod)), 403)).toBe("FORBIDDEN");

    const outsider = await makeAppUser();
    expect(await errorCode(await addMod(community.name, { username: outsider.username, permissions: POSTS_ONLY }, ownerToken), 409)).toBe("CONFLICT");
    expect(await errorCode(await addMod(community.name, { username: member.username }, ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await removeMod(community.name, owner.id, ownerToken), 409)).toBe("CONFLICT");

    const global = await makeAppUser();
    await makeGlobalModerator(global);
    await json<MessageResponse>(await addMod(community.name, { username: member.username, permissions: POSTS_ONLY }, await tokenFor(global)), 201);
  });
});

describe("community status, transfer and deletion", () => {
  it("closes with a reason and reopens", async () => {
    const { community, ownerToken } = await setup();
    await json<MessageResponse>(await setStatus(community.name, { closed: true, reason: "Semester over" }, ownerToken), 200);
    expect((await prisma.community.findUniqueOrThrow({ where: { id: community.id } })).status).toBe("CLOSED");
    let data = await json<CommunitySettingsResponse>(await settings(community.name, ownerToken), 200);
    expect(data.community.isClosed).toBe(true);
    await json<MessageResponse>(await setStatus(community.name, { closed: false }, ownerToken), 200);
    data = await json<CommunitySettingsResponse>(await settings(community.name, ownerToken), 200);
    expect(data.community.isClosed).toBe(false);
  });

  it("only lets the owner transfer, to a member", async () => {
    const { member, community, ownerToken } = await setup();
    const outsider = await makeAppUser();
    expect(await errorCode(await transfer(community.name, outsider.username!, ownerToken), 409)).toBe("CONFLICT");
    expect(await errorCode(await transfer(community.name, member.username!, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    await json<MessageResponse>(await transfer(community.name, member.username!, ownerToken), 200);
    expect((await prisma.community.findUniqueOrThrow({ where: { id: community.id } })).ownerId).toBe(member.id);
  });

  it("deletes only for the owner who types the name", async () => {
    const { member, community, ownerToken } = await setup();
    expect(await errorCode(await remove(community.name, "wrong", ownerToken), 400)).toBe("INVALID");
    expect(await errorCode(await remove(community.name, community.name, await tokenFor(member)), 403)).toBe("FORBIDDEN");
    await json<MessageResponse>(await remove(community.name, community.name, ownerToken), 200);
    expect(await prisma.community.count({ where: { deletedAt: null, id: community.id } })).toBe(0);
  });
});
