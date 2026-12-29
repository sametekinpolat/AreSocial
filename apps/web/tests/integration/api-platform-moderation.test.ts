import { describe, expect, it } from "vitest";
import type { MessageResponse, MeResponse, PlatformReportsResponse, ReportedMessageContext } from "@aresocial/shared/api";
import { GET as meRoute } from "@/app/api/v1/me/route";
import { GET as reportsRoute } from "@/app/api/v1/moderation/reports/route";
import { POST as decideRoute } from "@/app/api/v1/moderation/reports/[id]/route";
import { POST as messagesRoute } from "@/app/api/v1/moderation/reports/[id]/messages/route";
import { prisma } from "@/lib/prisma";
import { sendMessage } from "@/lib/services/messages";
import { reportComment, reportMessage, reportPost, reportUser } from "@/lib/services/reports";
import { ctx, errorCode, json, makeAppUser, postJson, request, tokenFor } from "./api-helpers";
import { expectOk, join, makeComment, makeCommunity, makeGlobalModerator, makePost } from "./factories";

/** Site-wide reports in the app (#464): the web's /moderation queue under `/api/v1/moderation`. */

const base = "/api/v1/moderation/reports";
const list = (token?: string, query?: Record<string, string>) => reportsRoute(request(base, { token, query }), ctx());
const decide = (id: string, body: unknown, token?: string) => decideRoute(postJson(`${base}/${id}`, body, { token }), ctx({ id }));
const openMessages = (id: string, token?: string) => messagesRoute(postJson(`${base}/${id}/messages`, {}, { token }), ctx({ id }));
const SPAM = { category: "SPAM" } as const;

async function setup() {
  const [owner, author, reporter, mod] = await Promise.all([makeAppUser(), makeAppUser(), makeAppUser(), makeAppUser()]);
  await makeGlobalModerator(mod);
  const community = await makeCommunity(owner);
  await Promise.all([join(author, community), join(reporter, community)]);
  const post = await makePost(author, community);
  const reportOf = (where: { postId?: string; commentId?: string; messageId?: string; reportedUserId?: string }) =>
    prisma.report.findFirstOrThrow({ where: { reporterId: reporter.id, ...where } });
  /** The report as the app sees it. */
  const seen = async (id: string, token: string, status = "PENDING") =>
    (await json<PlatformReportsResponse>(await list(token, { status }), 200)).items.find((r) => r.id === id);
  return { owner, author, reporter, mod, community, post, reportOf, seen, token: await tokenFor(mod) };
}

describe("/api/v1/moderation/reports", () => {
  it("lists posts, comments, profiles and messages, never a message's text", async () => {
    const s = await setup();
    const comment = await makeComment(s.author, s.post);
    const { message } = expectOk(await sendMessage(s.author.id, s.reporter.id, "Hidden threat"));
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    expectOk(await reportComment(s.reporter.id, comment.id, SPAM));
    expectOk(await reportUser(s.reporter.id, s.author.id, SPAM));
    expectOk(await reportMessage(s.reporter.id, message.id, SPAM));

    const data = await json<PlatformReportsResponse>(await list(s.token), 200);
    const mine = data.items.filter((r) => r.reporter?.id === s.reporter.id);
    expect(mine).toHaveLength(4);
    expect(mine.find((r) => r.post)).toMatchObject({
      status: "PENDING",
      platformStatus: "PENDING",
      community: { name: s.community.name },
      post: { id: s.post.id, isDeleted: false, removalLevel: null, body: null, photoCount: 0 },
    });
    expect(mine.find((r) => r.comment)).toMatchObject({ comment: { id: comment.id, post: { id: s.post.id } } });
    const aboutMessage = mine.find((r) => r.message)!;
    expect(aboutMessage).toMatchObject({ community: null, message: { id: message.id, deletedAt: null, removedAt: null } });
    expect(typeof aboutMessage.message!.createdAt).toBe("string");
    expect(JSON.stringify(data)).not.toContain("Hidden threat");
  });

  it("refuses guests, community owners, and a global moderator without an authenticator app, on every route", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    const report = await s.reportOf({ postId: s.post.id });
    const noApp = await makeAppUser();
    await makeGlobalModerator(noApp, { withAuthenticator: false });

    expect(await errorCode(await list(), 401)).toBe("UNAUTHORIZED");
    for (const token of [await tokenFor(s.owner), await tokenFor(noApp)]) {
      expect(await errorCode(await list(token), 403)).toBe("FORBIDDEN");
      expect(await errorCode(await decide(report.id, { decision: "dismiss" }, token), 403)).toBe("FORBIDDEN");
      expect(await errorCode(await openMessages(report.id, token), 403)).toBe("FORBIDDEN");
    }
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).platformStatus).toBe("PENDING");
  });

  it("hides the reporter of a report about the viewer, and refuses their decision", async () => {
    const s = await setup();
    expectOk(await reportUser(s.reporter.id, s.mod.id, SPAM));
    const report = await s.reportOf({ reportedUserId: s.mod.id });
    expect(await s.seen(report.id, s.token)).toMatchObject({ aboutYou: true, reporter: null });
    expect((await decide(report.id, { decision: "dismiss" }, s.token)).status).toBe(403);
  });

  it("removes with a reason only, logs it, tells the author, and answers a second decision with a conflict", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    const { id } = await s.reportOf({ postId: s.post.id });
    expect(await errorCode(await decide(id, { decision: "remove" }, s.token), 400)).toBe("INVALID");
    expect(await errorCode(await decide(id, { decision: "ban" }, s.token), 400)).toBe("INVALID");

    expect(await json<MessageResponse>(await decide(id, { decision: "remove", reason: "Spam links" }, s.token), 200)).toEqual({
      message: "Removed and resolved.",
    });
    expect(await prisma.post.findUniqueOrThrow({ where: { id: s.post.id } })).toMatchObject({ isDeleted: true, removalLevel: "PLATFORM" });
    expect(await prisma.modLog.count({ where: { moderatorId: s.mod.id, action: "RESOLVE_REPORT" } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: s.author.id, type: "MODERATION" } })).toBe(1);
    expect(await s.seen(id, s.token, "RESOLVED")).toMatchObject({ platformStatus: "RESOLVED" });
    expect(await errorCode(await decide(id, { decision: "dismiss" }, s.token), 409)).toBe("CONFLICT");
  });

  it("resolves and dismisses without touching the content or the community's decision", async () => {
    const s = await setup();
    const comment = await makeComment(s.author, s.post);
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    expectOk(await reportComment(s.reporter.id, comment.id, SPAM));
    const [first, second] = [await s.reportOf({ postId: s.post.id }), await s.reportOf({ commentId: comment.id })];
    await json(await decide(first.id, { decision: "resolve" }, s.token), 200);
    await json(await decide(second.id, { decision: "dismiss" }, s.token), 200);
    expect(await s.seen(first.id, s.token, "RESOLVED")).toMatchObject({ status: "PENDING", post: { isDeleted: false } });
    expect(await s.seen(second.id, s.token, "DISMISSED")).toMatchObject({ status: "PENDING", comment: { isDeleted: false } });
  });

  it("brings a deleted community's post with its text", async () => {
    const s = await setup();
    await prisma.post.update({ where: { id: s.post.id }, data: { body: "Meet me outside" } });
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    await prisma.community.update({ where: { id: s.community.id }, data: { deletedAt: new Date() } });
    const { id } = await s.reportOf({ postId: s.post.id });
    expect(await s.seen(id, s.token)).toMatchObject({ communityDeleted: true, post: { body: "Meet me outside" } });
  });
});

describe("POST /api/v1/moderation/reports/{id}/messages", () => {
  it("opens the messages and logs every opening", async () => {
    const s = await setup();
    const { message } = expectOk(await sendMessage(s.author.id, s.reporter.id, "Hidden threat"));
    expectOk(await reportMessage(s.reporter.id, message.id, SPAM));
    const { id } = await s.reportOf({ messageId: message.id });
    const openings = () => prisma.evidenceAccessLog.count({ where: { actorId: s.mod.id, action: "VIEW_MESSAGES" } });

    await list(s.token);
    expect(await openings()).toBe(0);
    const context = await json<ReportedMessageContext>(await openMessages(id, s.token), 200);
    expect(context).toMatchObject({ messageId: message.id, messages: [{ id: message.id, text: "Hidden threat" }] });
    expect(await openings()).toBe(1);
    await json(await openMessages(id, s.token), 200);
    expect(await openings()).toBe(2);
  });

  it("finds nothing for a report about something else", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, SPAM));
    const { id } = await s.reportOf({ postId: s.post.id });
    expect(await errorCode(await openMessages(id, s.token), 404)).toBe("NOT_FOUND");
  });
});

describe("GET /api/v1/me", () => {
  it("says who has the global role, with or without an authenticator app", async () => {
    const [member, mod] = await Promise.all([makeAppUser(), makeAppUser()]);
    await makeGlobalModerator(mod, { withAuthenticator: false });
    const role = async (user: typeof mod) =>
      (await json<MeResponse>(await meRoute(request("/api/v1/me", { token: await tokenFor(user) }), ctx()), 200)).user.isGlobalModerator;
    expect(await role(mod)).toBe(true);
    expect(await role(member)).toBe(false);
  });
});
