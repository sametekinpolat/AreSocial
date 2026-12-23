import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  getPlatformReports,
  getReportOptions,
  ownReportError,
  reportComment,
  reportPost,
  reportUser,
  reviewPlatformReport,
} from "@/lib/services/reports";
import { getModerationPanel, resolveReportWithAction, reviewReport } from "@/lib/services/moderation";
import { REPORT_LIMITS, type ReportInput } from "@aresocial/shared/validations/report";
import {
  expectFail,
  expectOk,
  join,
  makeComment,
  makeCommunity,
  makeGlobalModerator,
  makeModerator,
  makePost,
  makeUser,
} from "./factories";

/** A community with a rule, a post and a comment by `author`, a `reporter` and a global moderator. */
async function setup() {
  const owner = await makeUser({ username: "owner" });
  const author = await makeUser({ username: "author" });
  const reporter = await makeUser({ username: "reporter" });
  const globalMod = await makeUser({ username: "global" });
  await makeGlobalModerator(globalMod);
  const community = await makeCommunity(owner, "arel");
  await join(author, community);
  const rule = await prisma.communityRule.create({ data: { communityId: community.id, title: "Be kind" } });
  const post = await makePost(author, community);
  const comment = await makeComment(author, post);
  return { owner, author, reporter, globalMod, community, rule, post, comment };
}

const ruleReport = (ruleId: string, note?: string): ReportInput => ({ category: "COMMUNITY_RULE", ruleId, note });
const HATE: ReportInput = { category: "HATE" };
const HARASSING_ME: ReportInput = { category: "HARASSMENT", detail: "ME" };

/** A post that lives on its author's own profile. */
async function makeProfilePost(author: { id: string; username: string | null }) {
  const profile = await prisma.community.create({
    data: { name: `u_${author.username}`, ownerId: author.id, linkedUserId: author.id, isUserProfile: true },
  });
  await join(author, profile);
  return makePost(author, profile);
}

describe("community-rule reports", () => {
  it("go to the community only, with the chosen rule", async () => {
    const s = await setup();

    expect(expectOk(await reportPost(s.reporter.id, s.post.id, ruleReport(s.rule.id, "  mean  ")))).toEqual({
      duplicate: false,
    });

    expect(await prisma.report.findFirstOrThrow()).toMatchObject({
      reporterId: s.reporter.id,
      communityId: s.community.id,
      reportedUserId: s.author.id,
      postId: s.post.id,
      ruleId: s.rule.id,
      category: null,
      customReason: "mean",
      status: "PENDING",
      platformStatus: null,
    });
    expect(expectOk(await getPlatformReports(s.globalMod.id))).toEqual([]);
  });

  it("need a rule from this community", async () => {
    const s = await setup();
    const other = await makeCommunity(s.owner, "other");
    const foreignRule = await prisma.communityRule.create({ data: { communityId: other.id, title: "Other rule" } });

    expectFail(await reportPost(s.reporter.id, s.post.id, { category: "COMMUNITY_RULE" }), "INVALID");
    expectFail(await reportPost(s.reporter.id, s.post.id, ruleReport(foreignRule.id)), "INVALID");
    expect(await prisma.report.count()).toBe(0);
  });

  it("aren't possible for users or posts on a profile", async () => {
    const s = await setup();
    const profilePost = await makeProfilePost(s.author);

    expectFail(await reportUser(s.reporter.id, s.author.id, ruleReport(s.rule.id)), "INVALID");
    expectFail(await reportPost(s.reporter.id, profilePost.id, ruleReport(s.rule.id)), "INVALID");
  });
});

describe("site-wide reports", () => {
  it("on a post reach the community and the global moderators", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, HATE));

    expect(await prisma.report.findFirstOrThrow()).toMatchObject({
      communityId: s.community.id,
      category: "HATE",
      ruleId: null,
      status: "PENDING",
      platformStatus: "PENDING",
    });
    expect((await getModerationPanel(s.community.id, s.globalMod.id)).reports).toHaveLength(1);
    expect(expectOk(await getPlatformReports(s.globalMod.id))).toHaveLength(1);
  });

  it("store the follow-up answer, which some categories require", async () => {
    const s = await setup();
    expectFail(await reportComment(s.reporter.id, s.comment.id, { category: "HARASSMENT" }), "INVALID");
    expectFail(await reportComment(s.reporter.id, s.comment.id, { category: "HARASSMENT", detail: "NOBODY" }), "INVALID");
    expectFail(await reportComment(s.reporter.id, s.comment.id, { category: "HATE", detail: "ME" }), "INVALID");

    expectOk(await reportComment(s.reporter.id, s.comment.id, HARASSING_ME));
    expect(await prisma.report.findFirstOrThrow()).toMatchObject({ category: "HARASSMENT", categoryDetail: "ME" });
  });

  it("about a user or a profile post go to global moderators only", async () => {
    const s = await setup();
    const profilePost = await makeProfilePost(s.author);

    expectOk(await reportUser(s.reporter.id, s.author.id, HARASSING_ME));
    expectOk(await reportPost(s.reporter.id, profilePost.id, { category: "PERSONAL_INFO", detail: "ME" }));

    const reports = await prisma.report.findMany();
    expect(reports.every((r) => r.communityId === null && r.platformStatus === "PENDING")).toBe(true);
    // The profile's owner is the reported user: they must not see these.
    const profile = await prisma.community.findFirstOrThrow({ where: { isUserProfile: true } });
    expect((await getModerationPanel(profile.id, s.globalMod.id)).reports).toEqual([]);
    expect(expectOk(await getPlatformReports(s.globalMod.id))).toHaveLength(2);
  });

  it("in Other need a note, and reach global moderators like any category", async () => {
    const s = await setup();
    expectFail(await reportPost(s.reporter.id, s.post.id, { category: "OTHER" }), "INVALID");

    expectOk(await reportPost(s.reporter.id, s.post.id, { category: "OTHER", note: "Selling exam answers" }));
    expect(await prisma.report.findFirstOrThrow()).toMatchObject({
      category: "OTHER",
      customReason: "Selling exam answers",
      platformStatus: "PENDING",
    });
  });

  it("refuse notes over the limit", async () => {
    const s = await setup();
    const note = "x".repeat(REPORT_LIMITS.noteMax + 1);
    expectFail(await reportPost(s.reporter.id, s.post.id, { ...HATE, note }), "INVALID");
  });
});

describe("who can report what", () => {
  it("refuses your own post, comment or account, and missing items", async () => {
    const s = await setup();
    expectFail(await reportPost(s.author.id, s.post.id, HATE), "INVALID");
    expectFail(await reportComment(s.author.id, s.comment.id, HATE), "INVALID");
    expectFail(await reportUser(s.reporter.id, s.reporter.id, HATE), "INVALID");

    expectFail(await reportUser(s.reporter.id, crypto.randomUUID(), HATE), "NOT_FOUND");
    expectFail(await reportPost(s.reporter.id, crypto.randomUUID(), HATE), "NOT_FOUND");
    await prisma.post.update({ where: { id: s.post.id }, data: { isDeleted: true } });
    expectFail(await reportPost(s.reporter.id, s.post.id, HATE), "NOT_FOUND");
    expect(await prisma.report.count()).toBe(0);
  });

  it("doesn't file a second report while the first is still open", async () => {
    const s = await setup();
    const other = await makeUser({ username: "other" });

    expectOk(await reportPost(s.reporter.id, s.post.id, HATE));
    expect(expectOk(await reportPost(s.reporter.id, s.post.id, ruleReport(s.rule.id)))).toEqual({ duplicate: true });
    expectOk(await reportPost(other.id, s.post.id, HATE));
    // The post, its comment and its author are different items.
    expectOk(await reportComment(s.reporter.id, s.comment.id, HATE));
    expectOk(await reportUser(s.reporter.id, s.author.id, HATE));
    expect(await prisma.report.count()).toBe(4);

    // Closed by the community but still open for global moderators: still a duplicate.
    const first = await prisma.report.findFirstOrThrow({ where: { reporterId: s.reporter.id, postId: s.post.id } });
    expectOk(await reviewReport(s.owner.id, first.id, s.community.id, "dismiss"));
    expect(expectOk(await reportPost(s.reporter.id, s.post.id, HATE))).toEqual({ duplicate: true });

    // Closed on both sides: a new report is filed.
    expectOk(await reviewPlatformReport(s.globalMod.id, first.id, "dismiss"));
    expect(expectOk(await reportPost(s.reporter.id, s.post.id, HATE))).toEqual({ duplicate: false });
  });
});

describe("getReportOptions", () => {
  it("offers the community's rules for its posts and comments", async () => {
    const s = await setup();
    expect(expectOk(await getReportOptions(s.reporter.id, { kind: "post", postId: s.post.id }))).toEqual({
      community: { name: "arel", rules: [{ id: s.rule.id, title: "Be kind", description: null }] },
    });
    expect(expectOk(await getReportOptions(s.reporter.id, { kind: "comment", commentId: s.comment.id })).community?.name).toBe(
      "arel"
    );
    expectFail(await getReportOptions(s.author.id, { kind: "post", postId: s.post.id }), "INVALID");
  });

  it("offers no community for users, profile posts or communities without rules", async () => {
    const s = await setup();
    const profilePost = await makeProfilePost(s.author);
    const noRules = await makeCommunity(s.owner, "norules");
    await join(s.author, noRules);
    const plainPost = await makePost(s.author, noRules);

    for (const target of [
      { kind: "user" as const, userId: s.author.id },
      { kind: "post" as const, postId: profilePost.id },
      { kind: "post" as const, postId: plainPost.id },
    ]) {
      expect(expectOk(await getReportOptions(s.reporter.id, target))).toEqual({ community: null });
    }
    expectFail(await getReportOptions(s.reporter.id, { kind: "user", userId: s.reporter.id }), "INVALID");
  });
});

describe("the global moderators' queue", () => {
  it("is for global moderators only", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, HATE));
    const report = await prisma.report.findFirstOrThrow();

    expectFail(await getPlatformReports(s.owner.id), "FORBIDDEN");
    expectFail(await reviewPlatformReport(s.owner.id, report.id, "dismiss"), "FORBIDDEN");
  });

  it("keeps its own status: a community dismissal doesn't close it, and its decision doesn't close the community's", async () => {
    const s = await setup();
    expectOk(await reportPost(s.reporter.id, s.post.id, HATE));
    const report = await prisma.report.findFirstOrThrow();

    expectOk(await reviewReport(s.owner.id, report.id, s.community.id, "dismiss"));
    expect(expectOk(await getPlatformReports(s.globalMod.id))[0]).toMatchObject({
      status: "DISMISSED",
      platformStatus: "PENDING",
    });

    expectOk(await reviewPlatformReport(s.globalMod.id, report.id, "resolve"));
    expectFail(await reviewPlatformReport(s.globalMod.id, report.id, "dismiss"), "CONFLICT");
    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({
      status: "DISMISSED",
      platformStatus: "RESOLVED",
    });

    // The other way round: the community resolving doesn't touch the global status.
    const second = await makeUser({ username: "second" });
    expectOk(await reportComment(second.id, s.comment.id, HATE));
    const commentReport = await prisma.report.findFirstOrThrow({ where: { commentId: s.comment.id } });
    expectOk(await resolveReportWithAction(s.owner.id, commentReport.id, s.community.id, "none"));
    expect((await prisma.report.findUniqueOrThrow({ where: { id: commentReport.id } })).platformStatus).toBe("PENDING");
  });

  it("can remove the content, which settles every open report about it", async () => {
    const s = await setup();
    const other = await makeUser({ username: "other" });
    expectOk(await reportPost(s.reporter.id, s.post.id, HATE));
    expectOk(await reportPost(other.id, s.post.id, ruleReport(s.rule.id)));
    const [siteWide, communityOnly] = await prisma.report.findMany({ orderBy: { createdAt: "asc" } });

    expectOk(await reviewPlatformReport(s.globalMod.id, siteWide.id, "remove", "Breaks the rules"));

    expect(await prisma.post.findUniqueOrThrow({ where: { id: s.post.id } })).toMatchObject({
      status: "REMOVED",
      isDeleted: true,
    });
    expect(await prisma.report.findUniqueOrThrow({ where: { id: siteWide.id } })).toMatchObject({
      status: "RESOLVED",
      platformStatus: "RESOLVED",
    });
    expect((await prisma.report.findUniqueOrThrow({ where: { id: communityOnly.id } })).status).toBe("RESOLVED");
    expect((await prisma.modLog.findMany()).map((l) => l.action).sort()).toEqual(["REMOVE_POST", "RESOLVE_REPORT"]);
  });

  it("closes both statuses of reports that belong to no community, and logs without one", async () => {
    const s = await setup();
    expectOk(await reportUser(s.reporter.id, s.author.id, HARASSING_ME));
    const report = await prisma.report.findFirstOrThrow();

    expectFail(await reviewPlatformReport(s.globalMod.id, report.id, "remove", "Breaks the rules"), "INVALID");
    expectOk(await reviewPlatformReport(s.globalMod.id, report.id, "dismiss"));

    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({
      status: "DISMISSED",
      platformStatus: "DISMISSED",
    });
    expect(await prisma.modLog.findFirstOrThrow()).toMatchObject({
      communityId: null,
      action: "DISMISS_REPORT",
      targetUserId: s.author.id,
    });
  });

  it("lists what each report points to", async () => {
    const s = await setup();
    expectOk(await reportComment(s.reporter.id, s.comment.id, HARASSING_ME));

    expect(expectOk(await getPlatformReports(s.globalMod.id))).toEqual([
      expect.objectContaining({
        category: "HARASSMENT",
        categoryDetail: "ME",
        community: { name: "arel" },
        reporter: expect.objectContaining({ username: "reporter" }),
        reportedUser: expect.objectContaining({ username: "author" }),
        comment: expect.objectContaining({
          id: s.comment.id,
          isDeleted: false,
          post: { id: s.post.id, title: s.post.title, community: { name: "arel" } },
        }),
      }),
    ]);
  });
});

describe("reports about moderators (#142)", () => {
  /** setup() plus a co-moderator with every permission, and a post by the owner. */
  async function withStaff() {
    const s = await setup();
    const coMod = await makeUser({ username: "comod" });
    await makeModerator(coMod, s.community, { canManagePosts: true, canRestrictUsers: true });
    const ownerPost = await makePost(s.owner, s.community, "Owner's post");
    return { ...s, coMod, ownerPost };
  }

  it("also go to the global moderators, even for a community rule", async () => {
    const s = await withStaff();
    expectOk(await reportPost(s.reporter.id, s.ownerPost.id, ruleReport(s.rule.id)));

    expect(await prisma.report.findFirstOrThrow()).toMatchObject({
      aboutModerator: true,
      status: "PENDING",
      platformStatus: "PENDING",
    });
    expect(expectOk(await getPlatformReports(s.globalMod.id))).toEqual([
      expect.objectContaining({ aboutModerator: true, rule: { title: "Be kind" }, aboutYou: false }),
    ]);
  });

  it("are flagged for co-moderators' content too, but not for ordinary members", async () => {
    const s = await withStaff();
    const coModPost = await makePost(s.coMod, s.community, "Co-mod post");

    expectOk(await reportPost(s.reporter.id, coModPost.id, ruleReport(s.rule.id)));
    expectOk(await reportPost(s.reporter.id, s.post.id, ruleReport(s.rule.id)));

    const reports = await prisma.report.findMany({ select: { postId: true, aboutModerator: true, platformStatus: true } });
    expect(reports).toEqual(
      expect.arrayContaining([
        { postId: coModPost.id, aboutModerator: true, platformStatus: "PENDING" },
        { postId: s.post.id, aboutModerator: false, platformStatus: null },
      ])
    );
  });

  it("can't be resolved, dismissed or acted on by the reported moderator", async () => {
    const s = await withStaff();
    expectOk(await reportPost(s.reporter.id, s.ownerPost.id, ruleReport(s.rule.id)));
    const report = await prisma.report.findFirstOrThrow();

    expectFail(await reviewReport(s.owner.id, report.id, s.community.id, "dismiss"), "FORBIDDEN");
    expectFail(await reviewReport(s.owner.id, report.id, s.community.id, "resolve"), "FORBIDDEN");
    expectFail(await resolveReportWithAction(s.owner.id, report.id, s.community.id, "none"), "FORBIDDEN");
    expectFail(await resolveReportWithAction(s.owner.id, report.id, s.community.id, "ban"), "FORBIDDEN");

    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({ status: "PENDING" });
    expect(await prisma.post.findUniqueOrThrow({ where: { id: s.ownerPost.id } })).toMatchObject({ isDeleted: false });
    expect(await prisma.communityRestriction.count()).toBe(0);
  });

  it("say so first, even to a moderator who can't manage posts (#407)", async () => {
    const s = await setup();
    const mod = await makeUser({ username: "flagless" });
    await makeModerator(mod, s.community);
    const comment = await makeComment(mod, s.post, "by a moderator");
    expectOk(await reportComment(s.reporter.id, comment.id, ruleReport(s.rule.id)));
    const report = await prisma.report.findFirstOrThrow();

    const result = await resolveReportWithAction(mod.id, report.id, s.community.id, "none");
    expect(result).toEqual(ownReportError());
  });

  it("can be handled by another moderator of the community", async () => {
    const s = await withStaff();
    expectOk(await reportPost(s.reporter.id, s.ownerPost.id, ruleReport(s.rule.id)));
    const report = await prisma.report.findFirstOrThrow();

    expectOk(await reviewReport(s.coMod.id, report.id, s.community.id, "dismiss"));
    // The community's decision doesn't close the global moderators' copy.
    expect(await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).toMatchObject({
      status: "DISMISSED",
      platformStatus: "PENDING",
    });
  });

  it("show the reported moderator the report, but not who filed it", async () => {
    const s = await withStaff();
    expectOk(await reportPost(s.reporter.id, s.ownerPost.id, ruleReport(s.rule.id)));

    const ownerView = (await getModerationPanel(s.community.id, s.owner.id)).reports;
    expect(ownerView).toEqual([expect.objectContaining({ aboutYou: true, reporter: null })]);

    const coModView = (await getModerationPanel(s.community.id, s.coMod.id)).reports;
    expect(coModView).toEqual([expect.objectContaining({ aboutYou: false, reporter: { id: s.reporter.id, username: "reporter" } })]);
  });

  it("about a global moderator go to the other global moderators", async () => {
    const s = await setup();
    const otherGlobal = await makeUser({ username: "global2" });
    await makeGlobalModerator(otherGlobal);
    await join(s.globalMod, s.community);
    const post = await makePost(s.globalMod, s.community, "Global mod's post");
    expectOk(await reportPost(s.reporter.id, post.id, HATE));
    const report = await prisma.report.findFirstOrThrow();

    expect(expectOk(await getPlatformReports(s.globalMod.id))).toEqual([
      expect.objectContaining({ aboutYou: true, reporter: null }),
    ]);
    expectFail(await reviewPlatformReport(s.globalMod.id, report.id, "dismiss"), "FORBIDDEN");
    expectFail(await reviewPlatformReport(s.globalMod.id, report.id, "remove", "Breaks the rules"), "FORBIDDEN");
    // Global moderators can moderate any community, so the community queue refuses them too.
    expectFail(await reviewReport(s.globalMod.id, report.id, s.community.id, "dismiss"), "FORBIDDEN");

    expectOk(await reviewPlatformReport(otherGlobal.id, report.id, "resolve"));
  });
});
