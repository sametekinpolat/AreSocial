import { describe, expect, it } from "vitest";
import { POST as createCommunityRoute } from "@/app/api/v1/communities/route";
import { limitAction } from "@/lib/action-limits";
import { actionRateLimits, type ActionLimit } from "@/lib/rate-limit";
import { ctx, errorCode, json, makeAppUser, postJson, tokenFor } from "./api-helpers";
import { makeUser } from "./factories";

/** Per-user limits on writing actions (#200). */

const SIZES: Record<ActionLimit, { points: number; duration: number }> = {
  post: { points: 10, duration: 600 },
  postEdit: { points: 30, duration: 600 },
  comment: { points: 30, duration: 300 },
  vote: { points: 120, duration: 60 },
  save: { points: 120, duration: 60 },
  community: { points: 3, duration: 86_400 },
  invite: { points: 20, duration: 3600 },
  membership: { points: 30, duration: 600 },
  event: { points: 10, duration: 3600 },
  rsvp: { points: 60, duration: 600 },
  block: { points: 30, duration: 600 },
  message: { points: 30, duration: 60 },
  session: { points: 20, duration: 600 },
};

describe("limitAction", () => {
  it("has the agreed sizes", () => {
    for (const [kind, size] of Object.entries(SIZES)) {
      const limiter = actionRateLimits[kind as ActionLimit];
      expect({ points: limiter.points, duration: limiter.duration }, kind).toEqual(size);
    }
  });

  it("allows `points` actions, then refuses with RATE_LIMITED, per user and per kind", async () => {
    const user = await makeUser();
    for (let i = 0; i < 10; i++) expect(await limitAction("post", user.id)).toBeNull();
    expect(await limitAction("post", user.id)).toMatchObject({ ok: false, code: "RATE_LIMITED" });

    // Other kinds and other users have their own budgets.
    expect(await limitAction("comment", user.id)).toBeNull();
    expect(await limitAction("post", (await makeUser()).id)).toBeNull();
  });
});

describe("POST /api/v1/communities limit", () => {
  it("refuses a fourth community in a day, sharing the budget with the website", async () => {
    const user = await makeAppUser();
    const token = await tokenFor(user);
    const create = (name: string) => createCommunityRoute(postJson("/api/v1/communities", { name }, { token }), ctx());

    // One created on the website (its server action spends the same budget).
    expect(await limitAction("community", user.id)).toBeNull();
    await json(await create(`Limit_A_${Date.now() % 1e6}`), 201);
    await json(await create(`Limit_B_${Date.now() % 1e6}`), 201);
    expect(await errorCode(await create(`Limit_C_${Date.now() % 1e6}`), 429)).toBe("RATE_LIMITED");
  });
});
