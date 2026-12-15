import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as reportRoute } from "@/app/api/v1/reports/route";
import { GET as optionsRoute } from "@/app/api/v1/reports/options/route";
import { GET as blocksRoute } from "@/app/api/v1/me/blocks/route";
import { PUT as blockRoute } from "@/app/api/v1/me/blocks/[userId]/route";
import { GET as profileRoute } from "@/app/api/v1/users/[username]/route";
import type { BlockResponse, BlockedUserItem, ReportOptionsResponse, ReportResponse, UserProfileResponse } from "@aresocial/shared/api";
import { join, makeComment, makeCommunity, makePost } from "./factories";
import { ctx, errorCode, json, makeAppUser, postJson, putJson, request, tokenFor } from "./api-helpers";

/**
 * Report and Block in the app (#163): `/api/v1/reports`, `/reports/options`
 * and `/me/blocks`. Both app stores require them for user content.
 */

async function setup() {
  const owner = await makeAppUser();
  const author = await makeAppUser();
  const reporter = await makeAppUser();
  const community = await makeCommunity(owner);
  await join(author, community);
  const rule = await prisma.communityRule.create({ data: { communityId: community.id, title: "Be kind" } });
  const post = await makePost(author, community);
  const comment = await makeComment(author, post);
  return { owner, author, reporter, community, rule, post, comment, token: await tokenFor(reporter) };
}

const options = (kind: string, id: string, token?: string) =>
  optionsRoute(request("/api/v1/reports/options", { token, query: { kind, id } }), ctx());
const report = (body: Record<string, unknown>, token?: string) => reportRoute(postJson("/api/v1/reports", body, { token }), ctx());
const setBlocked = (userId: string, blocked: unknown, token?: string) =>
  blockRoute(putJson(`/api/v1/me/blocks/${userId}`, { blocked }, { token }), ctx({ userId }));
const listBlocks = (token?: string) => blocksRoute(request("/api/v1/me/blocks", { token }), ctx());

describe("GET /api/v1/reports/options", () => {
  it("offers the community's rules for its posts and comments, and none for a user", async () => {
    const { community, rule, post, comment, author, token } = await setup();
    const expected = { community: { name: community.name, rules: [{ id: rule.id, title: "Be kind", description: null }] } };
    expect(await json<ReportOptionsResponse>(await options("post", post.id, token), 200)).toEqual(expected);
    expect(await json<ReportOptionsResponse>(await options("comment", comment.id, token), 200)).toEqual(expected);
    expect(await json<ReportOptionsResponse>(await options("user", author.id, token), 200)).toEqual({ community: null });
  });

  it("refuses your own content, unknown targets, bad input and guests", async () => {
    const { post, author } = await setup();
    const authorToken = await tokenFor(author);
    expect(await errorCode(await options("post", post.id, authorToken), 400)).toBe("INVALID");
    expect(await errorCode(await options("post", crypto.randomUUID(), authorToken), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await options("event", post.id, authorToken), 400)).toBe("INVALID");
    expect(await errorCode(await options("post", post.id), 401)).toBe("UNAUTHORIZED");
  });
});

describe("POST /api/v1/reports", () => {
  it("files reports on posts, comments and users, like the web's form", async () => {
    const { reporter, author, rule, post, comment, community, token } = await setup();

    const first = await json<ReportResponse>(
      await report({ kind: "post", id: post.id, category: "COMMUNITY_RULE", ruleId: rule.id, note: "  rude  " }, token),
      201
    );
    expect(first.duplicate).toBe(false);
    expect(first.message).toBe("Report sent to the community's moderators.");
    await json<ReportResponse>(await report({ kind: "comment", id: comment.id, category: "HARASSMENT", detail: "ME" }, token), 201);
    await json<ReportResponse>(await report({ kind: "user", id: author.id, category: "HATE" }, token), 201);

    const rows = await prisma.report.findMany({ where: { reporterId: reporter.id }, orderBy: { createdAt: "asc" } });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ postId: post.id, communityId: community.id, ruleId: rule.id, customReason: "rude", reportedUserId: author.id });
    expect(rows[1]).toMatchObject({ commentId: comment.id, category: "HARASSMENT", categoryDetail: "ME" });
    expect(rows[2]).toMatchObject({ reportedUserId: author.id, communityId: null, postId: null, commentId: null });
  });

  it("says so when the same report is still open, without filing it twice", async () => {
    const { reporter, post, token } = await setup();
    await json<ReportResponse>(await report({ kind: "post", id: post.id, category: "HATE" }, token), 201);
    const again = await json<ReportResponse>(await report({ kind: "post", id: post.id, category: "HATE" }, token), 201);
    expect(again).toEqual({ message: "You already reported this. It's being reviewed.", duplicate: true });
    expect(await prisma.report.count({ where: { reporterId: reporter.id } })).toBe(1);
  });

  it("refuses incomplete reports with the service's messages", async () => {
    const { post, author, token } = await setup();
    const fail = async (body: Record<string, unknown>, tk = token) => (await json<{ error: { message: string } }>(await report(body, tk), 400)).error.message;

    expect(await fail({ kind: "post", id: post.id, category: "HARASSMENT" })).toBe("Answer the question about this report.");
    expect(await fail({ kind: "post", id: post.id, category: "COMMUNITY_RULE" })).toBe("Pick the rule it breaks.");
    expect(await fail({ kind: "post", id: post.id, category: "NOPE" })).toBe("Pick what's wrong.");
    expect(await fail({ kind: "user", id: author.id, category: "HATE" }, await tokenFor(author))).toBe("You can't report yourself.");
    expect(await errorCode(await report({ kind: "post", id: post.id, category: "HATE" }), 401)).toBe("UNAUTHORIZED");
  });
});

describe("PUT /api/v1/me/blocks/{userId}", () => {
  it("blocks and unblocks, safely repeated, and lists the people you blocked", async () => {
    const { reporter, author, token } = await setup();

    expect(await json<BlockResponse>(await setBlocked(author.id, true, token), 200)).toMatchObject({ blocked: true });
    expect(await json<BlockResponse>(await setBlocked(author.id, true, token), 200)).toMatchObject({ blocked: true });
    expect(await prisma.userBlock.count({ where: { blockerId: reporter.id, blockedId: author.id } })).toBe(1);

    const listed = await json<BlockedUserItem[]>(await listBlocks(token), 200);
    expect(listed).toEqual([expect.objectContaining({ id: author.id, username: author.username })]);

    const profile = await json<UserProfileResponse>(
      await profileRoute(request(`/api/v1/users/${author.username}`, { token }), ctx({ username: author.username! })),
      200
    );
    expect(profile.viewerHasBlocked).toBe(true);

    expect(await json<BlockResponse>(await setBlocked(author.id, false, token), 200)).toEqual({ blocked: false, message: "Unblocked" });
    expect(await json<BlockResponse>(await setBlocked(author.id, false, token), 200)).toMatchObject({ blocked: false });
    expect(await json<BlockedUserItem[]>(await listBlocks(token), 200)).toEqual([]);
  });

  it("refuses yourself, unknown users, a missing flag and guests", async () => {
    const { reporter, author, token } = await setup();
    expect(await errorCode(await setBlocked(reporter.id, true, token), 400)).toBe("INVALID");
    expect(await errorCode(await setBlocked(crypto.randomUUID(), true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await setBlocked(author.id, "yes", token), 400)).toBe("INVALID");
    expect(await errorCode(await setBlocked("not-a-uuid", true, token), 404)).toBe("NOT_FOUND");
    expect(await errorCode(await setBlocked(author.id, true), 401)).toBe("UNAUTHORIZED");
    expect(await errorCode(await listBlocks(), 401)).toBe("UNAUTHORIZED");
  });
});
