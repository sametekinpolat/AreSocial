import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMUNITY_CLOSURE } from "@aresocial/shared/communities";
import type { CommunitySettingsResponse, MessageResponse, ModerationPanelResponse } from "@aresocial/shared/api";
import { MOD_REASON_MAX, moderationNoticeText } from "@aresocial/shared/moderation";
import { prisma } from "@/lib/prisma";
import { requestAccountDeletion } from "@/lib/services/account-deletion";
import { getDeletedCommunities, restoreCommunity } from "@/lib/services/deleted-communities";
import { deleteCommunity, getPlatformModerationOverview, setCommunityOpen, transferOwnership } from "@/lib/services/moderation";
import { listNotifications } from "@/lib/services/notifications";
import type { ExpoMessage } from "@/lib/services/push";
import { GET as panelRoute } from "@/app/api/v1/communities/[name]/moderation/route";
import { GET as settingsRoute } from "@/app/api/v1/communities/[name]/settings/route";
import { PUT as statusRoute } from "@/app/api/v1/communities/[name]/status/route";
import { POST as registerRoute } from "@/app/api/v1/me/push-token/route";
import { PASSWORD, ctx, json, makeAppUser, postJson, putJson, request, signInAs, tokenFor } from "./api-helpers";
import { ALL_PERMISSIONS, expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator } from "./factories";
import { pushRun } from "./push-helpers";

/** A community the global moderators closed stays closed until one of them reopens it (#408). */

const REASON = "Used to harass a student";

async function setup() {
  const [owner, mod, member, globalMod] = [await makeAppUser(), await makeAppUser(), await makeAppUser(), await makeAppUser()];
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner);
  await makeModerator(mod, community, ALL_PERMISSIONS);
  await join(member, community);
  await prisma.notification.deleteMany();
  const set = (user: { id: string }, open: boolean, reason?: unknown) => setCommunityOpen(user.id, community.id, open, reason);
  const state = () =>
    prisma.community.findUniqueOrThrow({
      where: { id: community.id },
      select: { status: true, closedByPlatform: true, platformCloseReason: true },
    });
  const logs = () =>
    prisma.modLog.findMany({
      where: { communityId: community.id },
      orderBy: { createdAt: "asc" },
      select: { action: true, moderatorId: true, details: true },
    });
  return { owner, mod, member, globalMod, community, set, state, logs };
}

const OPEN = { status: "ACTIVE", closedByPlatform: false, platformCloseReason: null };
const BY_OWNER = { status: "CLOSED", closedByPlatform: false, platformCloseReason: null };
const BY_PLATFORM = { status: "CLOSED", closedByPlatform: true, platformCloseReason: REASON };
const REFUSED = { ok: false, code: "FORBIDDEN", error: COMMUNITY_CLOSURE.byPlatform };

describe("closing and reopening", () => {
  it("keeps the owner from undoing a global moderator's closure", async () => {
    const w = await setup();
    expectOk(await w.set(w.globalMod, false, ` ${REASON} `));
    expect(await w.state()).toEqual(BY_PLATFORM);
    expect(await w.set(w.owner, true)).toEqual(REFUSED);
    expectFail(await w.set(w.owner, false, "Mine"), "CONFLICT");
    expectFail(await w.set(w.mod, true), "FORBIDDEN");
    expect(await w.state()).toEqual(BY_PLATFORM);

    expectOk(await w.set(w.globalMod, true));
    expect(await w.state()).toEqual(OPEN);
    expect(await w.logs()).toEqual([
      { action: "CLOSE_COMMUNITY", moderatorId: w.globalMod.id, details: { reason: REASON, byPlatform: true } },
      { action: "REOPEN_COMMUNITY", moderatorId: w.globalMod.id, details: { byPlatform: true } },
    ]);
  });

  it("leaves the owner's own closure as it was, reason optional", async () => {
    const w = await setup();
    expectOk(await w.set(w.owner, false, "Semester over"));
    expect(await w.state()).toEqual(BY_OWNER);
    expectOk(await w.set(w.owner, true));
    expectOk(await w.set(w.owner, false));
    expect((await w.logs()).map((l) => l.details)).toEqual([{ reason: "Semester over" }, null, { reason: null }]);
    expect(await prisma.notification.count()).toBe(0);
  });

  it("can be put on a community its owner closed, once", async () => {
    const w = await setup();
    expectOk(await w.set(w.owner, false));
    expectOk(await w.set(w.globalMod, false, REASON));
    expect(await w.state()).toEqual(BY_PLATFORM);
    expectFail(await w.set(w.globalMod, false, "Again"), "CONFLICT");
    expect(await w.set(w.owner, true)).toEqual(REFUSED);
    expectOk(await w.set(w.globalMod, true));
    expect(await w.state()).toEqual(OPEN);
  });

  it("needs a reason from a global moderator, within the limit", async () => {
    const w = await setup();
    for (const reason of [undefined, "   ", "x".repeat(MOD_REASON_MAX + 1), 5]) expectFail(await w.set(w.globalMod, false, reason), "INVALID");
    expect(await w.set(w.globalMod, false)).toMatchObject({ error: COMMUNITY_CLOSURE.reasonRequired });
    expect(await w.state()).toEqual(OPEN);
    expect(await w.logs()).toEqual([]);
    expectOk(await w.set(w.globalMod, false, "x".repeat(MOD_REASON_MAX)));
  });

  it("treats a global moderator as the owner in their own community", async () => {
    const w = await setup();
    await makeGlobalModerator(w.owner);
    expectOk(await w.set(w.owner, false));
    expect(await w.state()).toEqual(BY_OWNER);
    expectOk(await w.set(w.owner, true));

    expectOk(await w.set(w.globalMod, false, REASON));
    expect(await w.set(w.owner, true)).toEqual(REFUSED);
    expectOk(await w.set(w.globalMod, true));
  });

  it("ends closed by AreSocial when the owner reopens at the same moment", async () => {
    for (let i = 0; i < 5; i++) {
      const w = await setup();
      expectOk(await w.set(w.owner, false));
      const [, closing] = await Promise.all([w.set(w.owner, true), w.set(w.globalMod, false, REASON)]);
      expectOk(closing);
      expect(await w.state()).toEqual(BY_PLATFORM);
    }
  });
});

describe("the closure stays", () => {
  it("after a transfer, for the new owner too", async () => {
    const w = await setup();
    expectOk(await w.set(w.globalMod, false, REASON));
    expectOk(await transferOwnership(w.owner.id, w.community.id, w.member.username!));
    expect(await w.state()).toEqual(BY_PLATFORM);
    expect(await w.set(w.member, true)).toEqual(REFUSED);
    expectFail(await w.set(w.owner, true), "FORBIDDEN");
  });

  it.each([["with someone to take over", true], ["with nobody left", false]])("after the owner's account deletion, %s", async (_, takeOver) => {
    const w = await setup();
    if (!takeOver) {
      await prisma.communityModerator.deleteMany({ where: { communityId: w.community.id } });
      await prisma.communityMember.deleteMany({ where: { communityId: w.community.id } });
    }
    expectOk(await w.set(w.globalMod, false, REASON));
    expectOk(await requestAccountDeletion(w.owner.id, { confirmUsername: w.owner.username, password: PASSWORD }));
    expect(await w.state()).toEqual(BY_PLATFORM);
    expect((await w.logs()).filter((l) => l.action === "CLOSE_COMMUNITY")).toHaveLength(1);
    expect(await w.set(takeOver ? w.mod : w.owner, true)).toEqual(REFUSED);
  });

  it("after deleting and restoring", async () => {
    const w = await setup();
    expectOk(await w.set(w.globalMod, false, REASON));
    expectOk(await deleteCommunity(w.owner.id, w.community.id));
    expect(await getDeletedCommunities(w.globalMod.id)).toMatchObject({ data: [{ closedByPlatform: true }] });
    expectOk(await restoreCommunity(w.globalMod.id, { communityId: w.community.id, reason: "Asked by the owner" }));
    expect(await w.state()).toEqual(BY_PLATFORM);
    expect(await w.set(w.owner, true)).toEqual(REFUSED);
  });
});

describe("telling the owner", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends only them a notification and a push, without the moderator's name", async () => {
    vi.stubEnv("PUSH_NOTIFICATIONS", "expo");
    const w = await setup();
    const { accessToken } = await signInAs(w.owner);
    const token = `ExponentPushToken[${w.owner.id}]`;
    expect((await registerRoute(postJson("/api/v1/me/push-token", { token, platform: "ANDROID" }, { token: accessToken }), ctx())).status).toBeLessThan(300);
    await prisma.pushToken.updateMany({ data: { lastPushedAt: new Date(Date.now() - 60_000) } });

    expectOk(await w.set(w.globalMod, false, REASON));
    const pushed: ExpoMessage[] = [];
    await pushRun(async (messages) => {
      pushed.push(...messages);
      return messages.map((_, i) => ({ status: "ok" as const, id: `ticket-${i}` }));
    });
    expect(pushed).toMatchObject([{ to: token, title: "Moderation decision" }]);
    expect(JSON.stringify(pushed)).not.toContain(REASON);

    expectOk(await w.set(w.globalMod, true));
    const list = await listNotifications(w.owner.id);
    expect(list.map(moderationNoticeText)).toEqual([
      `The AreSocial team reopened your community c/${w.community.name}.`,
      `The AreSocial team closed your community c/${w.community.name}. Reason: ${REASON}`,
    ]);
    for (const n of list) expect(n).toMatchObject({ actorHandle: null, actorUsername: null, href: `/communities/${w.community.name}` });
    expect(await prisma.notification.count({ where: { userId: { not: w.owner.id } } })).toBe(0);
  });
});

describe("API and overview", () => {
  it("says who closed it, why, and who may reopen", async () => {
    const w = await setup();
    const { name } = w.community;
    const [ownerToken, globalToken] = [await tokenFor(w.owner), await tokenFor(w.globalMod)];
    const put = async (body: unknown, token: string) => statusRoute(putJson(`/api/v1/communities/${name}/status`, body, { token }), ctx({ name }));
    const settings = async (token: string) =>
      json<CommunitySettingsResponse>(await settingsRoute(request(`/api/v1/communities/${name}/settings`, { token }), ctx({ name })), 200);

    expect((await settings(ownerToken)).permissions.canReopen).toBe(true);
    // What an installed app sends when the reason is left empty.
    expect(await (await put({ closed: true }, globalToken)).json()).toMatchObject({ error: { code: "INVALID", message: COMMUNITY_CLOSURE.reasonRequired } });
    await json<MessageResponse>(await put({ closed: true, reason: REASON }, globalToken), 200);

    const refused = await put({ closed: false }, ownerToken);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ error: { code: "FORBIDDEN", message: COMMUNITY_CLOSURE.byPlatform } });

    const seen = { isClosed: true, closedByPlatform: true, platformCloseReason: REASON };
    expect(await settings(ownerToken)).toMatchObject({ community: seen, permissions: { canReopen: false } });
    expect(await settings(globalToken)).toMatchObject({ community: seen, permissions: { canReopen: true } });
    const panel = await panelRoute(request(`/api/v1/communities/${name}/moderation`, { token: ownerToken }), ctx({ name }));
    expect((await json<ModerationPanelResponse>(panel, 200)).community).toMatchObject({ isClosed: true, closedByPlatform: true });
    expect(await getPlatformModerationOverview(w.globalMod.id)).toMatchObject([{ status: "CLOSED", closedByPlatform: true }]);
  });
});
