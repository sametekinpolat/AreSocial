import { describe, expect, it, vi } from "vitest";
import { sendAccountDeletionCancelledEmail, sendAccountDeletionRequestedEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import {
  cancelAccountDeletion,
  getDeletionPlan,
  getDeletionStatus,
  requestAccountDeletion,
} from "@/lib/services/account-deletion";
import { checkSessionToken } from "@/lib/services/session-version";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { DELETE as cancelRoute, GET as planRoute, POST as requestRoute } from "@/app/api/v1/me/deletion/route";
import { GET as feedRoute } from "@/app/api/v1/feed/route";
import type { DeletionPlanResponse, DeletionScheduledResponse, MeResponse } from "@aresocial/shared/api";
import { ACCOUNT_DELETION } from "@aresocial/shared/validations/account-deletion";
import { expectFail, expectOk, join, makeCommunity, makeGlobalModerator, makeModerator, makeUser } from "./factories";
import { PASSWORD, ctx, errorCode, json, makeAppUser, postJson, request, signInAs, tokenFor } from "./api-helpers";

/** Deleting your account, part one (#144): request, hand-overs, the grace period, cancel. */

const confirm = (user: { username: string | null }, extra: Record<string, unknown> = {}) => ({
  confirmUsername: user.username,
  password: PASSWORD,
  ...extra,
});

const DAY = 86_400_000;
const days = (from: number, to: Date | string) => Math.round((new Date(to).getTime() - from) / DAY);

describe("requesting deletion", () => {
  it("schedules it 30 days out, saves the choice and signs every session out", async () => {
    const user = await makeAppUser();
    const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { sessionVersion: true } });
    const { accessToken } = await signInAs(user);
    const now = Date.now();

    const { scheduledAt } = expectOk(await requestAccountDeletion(user.id, confirm(user, { removeContent: true }), { now }));
    expect(days(now, scheduledAt)).toBe(ACCOUNT_DELETION.graceDays);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.deletionRemovesContent).toBe(true);
    expect(row.sessionVersion).toBe(before.sessionVersion + 1);
    expect(await getDeletionStatus(user.id)).toEqual({ scheduledAt, removesContent: true });
    expect(vi.mocked(sendAccountDeletionRequestedEmail)).toHaveBeenCalledWith(user.email, new Date(scheduledAt));

    // The app's session ended with the request.
    expect(await errorCode(await meRoute(request("/api/v1/me", { token: accessToken }), ctx()), 401)).toBe("UNAUTHORIZED");
    const ended = await prisma.mobileSession.findMany({ where: { userId: user.id } });
    expect(ended.every((s) => s.revokedReason === "ACCOUNT_DELETION")).toBe(true);
  });

  it("keeps content by default", async () => {
    const user = await makeAppUser();
    expectOk(await requestAccountDeletion(user.id, confirm(user)));
    expect(await getDeletionStatus(user.id)).toMatchObject({ removesContent: false });
  });

  it("needs the right username and password", async () => {
    const user = await makeAppUser();
    expectFail(await requestAccountDeletion(user.id, confirm(user, { confirmUsername: "someone_else" })), "INVALID");
    expectFail(await requestAccountDeletion(user.id, confirm(user, { password: "wrong-password-1" })), "INVALID");
    expectFail(await requestAccountDeletion(user.id, { confirmUsername: user.username }), "INVALID");
    expectFail(await requestAccountDeletion(user.id, {}), "INVALID");
    expect(await getDeletionStatus(user.id)).toBeNull();

    // Usernames are compared ignoring case.
    expectOk(await requestAccountDeletion(user.id, confirm(user, { confirmUsername: user.username!.toUpperCase() })));
  });

  it("asks accounts without a password for a sign-in from the last 10 minutes", async () => {
    const user = await makeUser({ passwordHash: null });
    const now = Date.now();
    const input = { confirmUsername: user.username };
    expectFail(await requestAccountDeletion(user.id, input, { now }), "FORBIDDEN");
    expectFail(await requestAccountDeletion(user.id, input, { now, reauthenticatedAt: now - 11 * 60_000 }), "FORBIDDEN");
    expectOk(await requestAccountDeletion(user.id, input, { now, reauthenticatedAt: now - 60_000 }));
  });

  it("can't be requested twice", async () => {
    const user = await makeAppUser();
    expectOk(await requestAccountDeletion(user.id, confirm(user)));
    expectFail(await requestAccountDeletion(user.id, confirm(user)), "CONFLICT");
  });
});

describe("communities the user owns", () => {
  it("go to the longest-serving moderator, then the longest-standing member, else close", async () => {
    const owner = await makeAppUser();
    const early = await makeUser();
    const late = await makeUser();
    const leaving = await makeUser();

    const modded = await makeCommunity(owner);
    await join(early, modded); // a member, but not a moderator
    await makeModerator(late, modded);
    // Another account that is itself leaving never inherits.
    await makeModerator(leaving, modded);
    await prisma.communityModerator.update({
      where: { userId_communityId: { userId: leaving.id, communityId: modded.id } },
      data: { assignedAt: new Date(Date.now() - 10 * DAY) },
    });
    await prisma.user.update({ where: { id: leaving.id }, data: { deletionScheduledAt: new Date(Date.now() + DAY) } });

    const membersOnly = await makeCommunity(owner);
    await join(late, membersOnly);
    await join(early, membersOnly);
    await prisma.communityMember.update({
      where: { userId_communityId: { userId: early.id, communityId: membersOnly.id } },
      data: { joinedAt: new Date(Date.now() - 5 * DAY) },
    });

    const alone = await makeCommunity(owner);

    const plan = expectOk(await getDeletionPlan(owner.id));
    const byName = Object.fromEntries(plan.communities.map((c) => [c.name, c]));
    expect(byName[modded.name]).toMatchObject({ via: "moderator", newOwner: { id: late.id } });
    expect(byName[membersOnly.name]).toMatchObject({ via: "member", newOwner: { id: early.id } });
    expect(byName[alone.name]).toMatchObject({ via: "closed", newOwner: null });

    expectOk(await requestAccountDeletion(owner.id, confirm(owner)));

    const after = await prisma.community.findMany({
      where: { id: { in: [modded.id, membersOnly.id, alone.id] } },
      select: { id: true, ownerId: true, status: true },
    });
    const state = Object.fromEntries(after.map((c) => [c.id, c]));
    expect(state[modded.id]).toMatchObject({ ownerId: late.id, status: "ACTIVE" });
    expect(state[membersOnly.id]).toMatchObject({ ownerId: early.id, status: "ACTIVE" });
    expect(state[alone.id]).toMatchObject({ ownerId: owner.id, status: "CLOSED" });

    // The new owners can manage everything, and the mod log says why.
    const newMod = await prisma.communityModerator.findUniqueOrThrow({
      where: { userId_communityId: { userId: early.id, communityId: membersOnly.id } },
    });
    expect(newMod).toMatchObject({ canManageSettings: true, canManagePosts: true, canRestrictUsers: true });
    const logs = await prisma.modLog.findMany({ where: { moderatorId: owner.id }, select: { communityId: true, action: true, targetUserId: true, details: true } });
    expect(logs).toEqual(
      expect.arrayContaining([
        { communityId: modded.id, action: "TRANSFER_COMMUNITY_OWNERSHIP", targetUserId: late.id, details: { reason: "account_deletion" } },
        { communityId: membersOnly.id, action: "TRANSFER_COMMUNITY_OWNERSHIP", targetUserId: early.id, details: { reason: "account_deletion" } },
        { communityId: alone.id, action: "CLOSE_COMMUNITY", targetUserId: null, details: { reason: "account_deletion" } },
      ])
    );
  });

  it("are not given back when the deletion is cancelled", async () => {
    const owner = await makeAppUser();
    const heir = await makeUser();
    const community = await makeCommunity(owner);
    await makeModerator(heir, community);
    expectOk(await requestAccountDeletion(owner.id, confirm(owner)));
    expectOk(await cancelAccountDeletion(owner.id));
    expect((await prisma.community.findUniqueOrThrow({ where: { id: community.id } })).ownerId).toBe(heir.id);
  });
});

describe("global moderators", () => {
  it("step down, with a mod log entry", async () => {
    const mod = await makeAppUser();
    await makeGlobalModerator(mod);
    await makeGlobalModerator(await makeUser());
    expect(expectOk(await getDeletionPlan(mod.id))).toMatchObject({ isGlobalModerator: true, isLastGlobalModerator: false });

    expectOk(await requestAccountDeletion(mod.id, confirm(mod)));
    expect(await prisma.globalModerator.findUnique({ where: { userId: mod.id } })).toBeNull();
    expect(await prisma.modLog.findFirst({ where: { moderatorId: mod.id, action: "GLOBAL_MODERATOR_STEP_DOWN" } })).toMatchObject({
      communityId: null,
    });
  });

  it("can't leave as the last one", async () => {
    const mod = await makeAppUser();
    await makeGlobalModerator(mod);
    expect(expectOk(await getDeletionPlan(mod.id)).isLastGlobalModerator).toBe(true);
    expectFail(await requestAccountDeletion(mod.id, confirm(mod)), "FORBIDDEN");
    expect(await prisma.globalModerator.count()).toBe(1);
    expect(await getDeletionStatus(mod.id)).toBeNull();
  });
});

describe("cancelling", () => {
  it("clears the request, and doing it twice is harmless", async () => {
    const user = await makeAppUser();
    expectOk(await requestAccountDeletion(user.id, confirm(user, { removeContent: true })));
    vi.mocked(sendAccountDeletionCancelledEmail).mockClear();
    expectOk(await cancelAccountDeletion(user.id));
    expect(vi.mocked(sendAccountDeletionCancelledEmail)).toHaveBeenCalledWith(user.email);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.deletionScheduledAt).toBeNull();
    expect(row.deletionRemovesContent).toBe(false);
    expectOk(await cancelAccountDeletion(user.id));
    expect(vi.mocked(sendAccountDeletionCancelledEmail)).toHaveBeenCalledTimes(1);
  });
});

describe("when email is down (#404)", () => {
  it("still schedules the deletion, and still cancels it", async () => {
    const user = await makeAppUser();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(sendAccountDeletionRequestedEmail).mockRejectedValueOnce(new Error("Email not sent (ECONNECTION)"));
    vi.mocked(sendAccountDeletionCancelledEmail).mockRejectedValueOnce(new Error("Email not sent (ECONNECTION)"));
    try {
      const { scheduledAt } = expectOk(await requestAccountDeletion(user.id, confirm(user)));
      expect(await getDeletionStatus(user.id)).toMatchObject({ scheduledAt });
      expectOk(await cancelAccountDeletion(user.id));
      expect(await getDeletionStatus(user.id)).toBeNull();
      await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2));
    } finally {
      log.mockRestore();
    }
  });
});

describe("web sessions", () => {
  it("carry the pending deletion from sign-in, and lose it on update after cancelling", async () => {
    const user = await makeAppUser();
    expectOk(await requestAccountDeletion(user.id, confirm(user)));

    const token = await checkSessionToken({ id: user.id }, { signedIn: true, trigger: "signIn" });
    expect(token?.deletionScheduledAt).toBeTruthy();

    expectOk(await cancelAccountDeletion(user.id));
    const updated = await checkSessionToken({ ...token! }, { signedIn: false, trigger: "update" });
    expect(updated?.deletionScheduledAt).toBeUndefined();
  });
});

describe("the app's API", () => {
  it("lets a pending account read /me and cancel, and nothing else", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);

    const plan = await json<DeletionPlanResponse>(await planRoute(request("/api/v1/me/deletion", { token }), ctx()), 200);
    expect(plan).toMatchObject({ hasPassword: true, communities: [], scheduledAt: null });

    const scheduled = await json<DeletionScheduledResponse>(
      await requestRoute(postJson("/api/v1/me/deletion", confirm(user), { token }), ctx()),
      200
    );
    expect(scheduled.scheduledAt).toBeTruthy();

    // Signing in again works, but only /me and cancelling answer.
    const again = await tokenFor(user);
    const me = await json<MeResponse>(await meRoute(request("/api/v1/me", { token: again }), ctx()), 200);
    expect(me.deletion).toEqual({ scheduledAt: scheduled.scheduledAt, removesContent: false });
    expect(await errorCode(await feedRoute(request("/api/v1/feed", { token: again }), ctx()), 403)).toBe("ACCOUNT_DELETION_PENDING");
    expect(await errorCode(await planRoute(request("/api/v1/me/deletion", { token: again }), ctx()), 403)).toBe("ACCOUNT_DELETION_PENDING");

    await json(await cancelRoute(request("/api/v1/me/deletion", { token: again }, { method: "DELETE" }), ctx()), 200);
    expect((await json<MeResponse>(await meRoute(request("/api/v1/me", { token: again }), ctx()), 200)).deletion).toBeNull();
    await json(await feedRoute(request("/api/v1/feed", { token: again }), ctx()), 200);
  });

  it("lets a pending account cancel before it finishes onboarding, which comes next (#469)", async () => {
    const user = await makeAppUser();
    expectOk(await requestAccountDeletion(user.id, confirm(user)));
    await prisma.user.update({ where: { id: user.id }, data: { mustChooseUsername: true } });
    const token = await tokenFor(user);
    const feed = async () => errorCode(await feedRoute(request("/api/v1/feed", { token }), ctx()), 403);

    expect(await feed()).toBe("ACCOUNT_DELETION_PENDING");
    await json(await cancelRoute(request("/api/v1/me/deletion", { token }, { method: "DELETE" }), ctx()), 200);
    expect(await getDeletionStatus(user.id)).toBeNull();
    expect(await feed()).toBe("ONBOARDING_REQUIRED");
  });

  it("refuses a wrong password, and tells password-less accounts to set one first (#269)", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    expect(
      await errorCode(await requestRoute(postJson("/api/v1/me/deletion", confirm(user, { password: "nope-nope-1" }), { token }), ctx()), 400)
    ).toBe("INVALID");

    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: null } });
    const refused = await requestRoute(postJson("/api/v1/me/deletion", confirm(user), { token }), ctx());
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({
      error: { code: "FORBIDDEN", message: "Your account has no password. Set one in Settings → Account, then come back to delete it." },
    });
    expect(await getDeletionStatus(user.id)).toBeNull();
  });
});
