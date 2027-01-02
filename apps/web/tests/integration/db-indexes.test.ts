import { Client } from "pg";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { accountIds } from "@/lib/services/account-lookup";
import { sendMessage } from "@/lib/services/messages";
import { getHomeFeed, getHomeFeedPage } from "@/lib/services/posts";
import { settleReportAlerts } from "@/lib/services/report-alerts";
import { expectOk, makeCommunity, makePost, makeUser } from "./factories";

/**
 * #197: the queries every page runs have an index to use. Test data is tiny,
 * so a sequential scan would always be cheapest; turning it off shows which
 * index the planner would pick once tables are large.
 */
async function plan(sql: string, ...params: unknown[]): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL enable_seqscan = off");
    const rows = await tx.$queryRawUnsafe<{ "QUERY PLAN": string }[]>(`EXPLAIN ${sql}`, ...params);
    return rows.map((r) => r["QUERY PLAN"]).join("\n");
  });
}

const someId = "00000000-0000-0000-0000-000000000001";

/**
 * Gives the planner realistic statistics for "Notification": a reader with
 * many notifications, most of them read. Without them the plan depends on
 * whatever auto-analyze last saw: with only a handful of rows, or only
 * unread ones, the (userId, createdAt) index wins the tie. Returns the
 * reader, so the query asks about someone the statistics know.
 */
async function realisticNotifications(): Promise<string> {
  const user = await makeUser();
  await prisma.$executeRaw`
    INSERT INTO "Notification" (id, "userId", type, "isRead", "createdAt")
    SELECT gen_random_uuid(), ${user.id}::uuid, 'REPLY', i % 20 <> 0, now() - i * interval '1 minute'
    FROM generate_series(1, 2000) AS i`;
  await prisma.$executeRawUnsafe(`ANALYZE "Notification"`);
  return user.id;
}

/**
 * Gives the planner realistic statistics for "Post": one community with
 * many posts, spread-out vote counts and creation times. On a near-empty
 * table (or one other tests just filled and emptied) the indexes tie, and
 * the planner may pick another one and sort.
 */
async function realisticPosts(minutesApart = 1): Promise<{ communityId: string; userId: string }> {
  const user = await makeUser();
  const community = await makeCommunity(user);
  const now = Date.now();
  await prisma.post.createMany({
    data: Array.from({ length: 2000 }, (_, i) => ({
      communityId: community.id,
      userId: user.id,
      title: `Post ${i}`,
      status: "PUBLISHED" as const,
      upvotes: (i * 37) % 500,
      downvotes: (i * 11) % 50,
      createdAt: new Date(now - i * minutesApart * 60_000),
    })),
  });
  // The tables the feed joins too: left over from other tests, their statistics can say
  // that almost every community is deleted, and the planner then expects no posts.
  await prisma.$executeRawUnsafe(`ANALYZE "Post", "Community", "User"`);
  return { communityId: community.id, userId: user.id };
}

/** 200 accounts, for tables that need many different people. */
async function manyPeople(prefix: string): Promise<{ id: string }[]> {
  const people = Array.from({ length: 200 }, (_, i) => ({
    id: crypto.randomUUID(),
    username: `${prefix}_${i}`,
    email: `${prefix}_${i}@example.test`,
  }));
  await prisma.user.createMany({ data: people });
  return people;
}

/**
 * The same for "UserBlock": 200 people who each blocked 5 others. Returns
 * one of them, who has blocked people and was blocked too.
 */
async function realisticBlocks(): Promise<string> {
  const people = await manyPeople("blocks");
  await prisma.userBlock.createMany({
    data: people.flatMap((blocker, i) =>
      [1, 2, 3, 4, 5].map((step) => ({ blockerId: blocker.id, blockedId: people[(i + step) % people.length].id }))
    ),
  });
  await prisma.$executeRawUnsafe(`ANALYZE "User", "UserBlock"`);
  return people[0].id;
}

/**
 * The same for "CommunityMember": 10 communities with the same 200 members.
 * With hardly any rows, reading the whole primary key costs as little as the
 * index on communityId, and less once earlier tests have left that one larger
 * (#542). Returns one of the communities.
 */
async function realisticMembers(): Promise<string> {
  const people = await manyPeople("members");
  const communities = Array.from({ length: 10 }, (_, i) => ({ id: crypto.randomUUID(), name: `members_${i}`, ownerId: people[0].id }));
  await prisma.community.createMany({ data: communities });
  await prisma.communityMember.createMany({
    data: communities.flatMap((community) => people.map((person) => ({ userId: person.id, communityId: community.id }))),
  });
  await prisma.$executeRawUnsafe(`ANALYZE "CommunityMember"`);
  return communities[0].id;
}

/** The same for "PostVote", which has the same keys: 10 posts with 200 votes each. Returns one of the posts. */
async function realisticVotes(): Promise<string> {
  const people = await manyPeople("votes");
  const community = await makeCommunity(people[0]);
  const posts = Array.from({ length: 10 }, (_, i) => ({
    id: crypto.randomUUID(),
    communityId: community.id,
    userId: people[0].id,
    title: `Post ${i}`,
  }));
  await prisma.post.createMany({ data: posts });
  await prisma.postVote.createMany({
    data: posts.flatMap((post) => people.map((person) => ({ userId: person.id, postId: post.id, voteValue: 1 }))),
  });
  await prisma.$executeRawUnsafe(`ANALYZE "PostVote"`);
  return posts[0].id;
}

/** The same for "Comment": a post with many top-level comments, and one with many replies. */
async function realisticComments(): Promise<{ postId: string; parentId: string }> {
  const user = await makeUser();
  const post = await makePost(user, await makeCommunity(user));
  const now = Date.now();
  const parent = await prisma.comment.create({ data: { postId: post.id, userId: user.id, body: "Parent" } });
  await prisma.comment.createMany({
    data: Array.from({ length: 2000 }, (_, i) => ({
      postId: post.id,
      userId: user.id,
      body: `Comment ${i}`,
      parentCommentId: i % 4 === 0 ? parent.id : null,
      createdAt: new Date(now - i * 60_000),
    })),
  });
  await prisma.$executeRawUnsafe(`ANALYZE "Comment"`);
  return { postId: post.id, parentId: parent.id };
}

type SentQuery = { text: string; values: unknown[] };

/** The queries Prisma really sends while `run` runs, as the driver gets them. */
async function sentQueries(run: () => Promise<unknown>): Promise<SentQuery[]> {
  const spy = vi.spyOn(Client.prototype, "query");
  try {
    await run();
    return spy.mock.calls.map(([query]) => query as unknown as SentQuery);
  } finally {
    spy.mockRestore();
  }
}

/**
 * Handwritten SQL isn't enough here: the index of #197 fitted
 * `status = 'PUBLISHED'`, but not the cast Prisma sends for it.
 */
describe("the queries Prisma sends for the home feed (#387)", () => {
  it.each(["guest", "signed in"])("read the posts by index and count only their comments (%s)", async (viewer) => {
    await realisticPosts();
    const viewerId = viewer === "guest" ? null : await realisticBlocks();
    const queries = await sentQueries(() => getHomeFeed(viewerId));

    const posts = queries.filter((q) => q.text.includes('FROM "public"."Post"'));
    expect(posts).toHaveLength(1);
    const feedPlan = await plan(posts[0].text, ...posts[0].values);
    expect(feedPlan).toContain("Post_not_deleted_createdAt_id_idx");
    expect(feedPlan).not.toContain('"Comment"');

    const comments = queries.filter((q) => q.text.includes('FROM "public"."Comment"'));
    expect(comments).toHaveLength(1);
    expect(comments[0].text).toMatch(/"postId" (IN|= ANY)/);
  });

  it("read only the last days' posts for Top (#420)", async () => {
    // One an hour: most are older than Top goes back, so reading only its days pays off.
    await realisticPosts(60);
    const queries = await sentQueries(() => getHomeFeedPage(null, null, "top"));
    const [posts] = queries.filter((q) => q.text.includes('FROM "public"."Post"'));
    expect(await plan(posts.text, ...posts.values)).toMatch(/Post_not_deleted_createdAt_id_idx[\s\S]*Index Cond: \(.*"createdAt" >/);
  });
});

describe("the account lookups Prisma sends (#417)", () => {
  it("find usernames and emails by index", async () => {
    const people = await manyPeople("lookups");
    await prisma.deletedAccount.createMany({ data: people });
    await prisma.$executeRawUnsafe(`ANALYZE "User", "DeletedAccount"`);

    for (const field of ["username", "email"] as const) {
      const queries = await sentQueries(() => accountIds(field, "LOOKUPS_7"));
      const plans = await Promise.all(queries.map((q) => plan(q.text, ...q.values)));
      expect(plans.join("\n")).toContain(`User_${field}_key`);
      expect(plans.join("\n")).toContain(`DeletedAccount_${field}_idx`);
    }
  });
});

describe("the limit check when sending a direct message (#481)", () => {
  it("looks for the first reply by the conversation's dates, and counts nothing after one", async () => {
    const [ada, ben, cy] = [await makeUser(), await makeUser(), await makeUser()];
    const { conversationId } = expectOk(await sendMessage(ada.id, ben.id, "Hi")).message;
    const elsewhere = expectOk(await sendMessage(ben.id, cy.id, "Hi")).message.conversationId;
    // A long conversation, and older messages Ben wrote to someone else: the lookup reads neither.
    await prisma.$executeRaw`
      INSERT INTO "Message" (id, "conversationId", "senderId", body, "createdAt")
      SELECT gen_random_uuid(), ${conversationId}::uuid, CASE WHEN i % 2 = 0 THEN ${ada.id}::uuid ELSE ${ben.id}::uuid END,
        'Hello', now() + i * interval '1 minute'
      FROM generate_series(1, 3000) AS i
      UNION ALL
      SELECT gen_random_uuid(), ${elsewhere}::uuid, ${ben.id}::uuid, 'Hello', now() - i * interval '1 minute'
      FROM generate_series(1, 500) AS i`;
    await prisma.$executeRawUnsafe(`ANALYZE "Message"`);

    const queries = await sentQueries(async () => expectOk(await sendMessage(ada.id, ben.id, "Hello again")));
    // The checks run before the message is stored; Prisma reads that one back after.
    const checks = queries.slice(0, queries.findIndex((q) => q.text?.startsWith("INSERT")));
    const reads = checks.filter((q) => q.text?.includes('"public"."Message"'));
    expect(reads).toHaveLength(1);
    const lookup = await plan(reads[0].text, ...reads[0].values);
    expect(lookup).toMatch(/^Limit/);
    expect(lookup).toContain("Message_conversationId_createdAt_idx");
    expect(lookup).not.toContain("Sort");
  });
});

type PlanNode = {
  "Relation Name"?: string;
  "Actual Rows": number;
  "Actual Loops": number;
  "Rows Removed by Filter"?: number;
  "Rows Removed by Index Recheck"?: number;
  Plans?: PlanNode[];
};

/** How many notifications a query really reads, with the plan Postgres picks by itself. */
async function notificationsRead({ text, values }: SentQuery): Promise<number> {
  const [row] = await prisma.$queryRawUnsafe<{ "QUERY PLAN": { Plan: PlanNode }[] }[]>(
    `EXPLAIN (ANALYZE, FORMAT JSON) ${text}`,
    ...values
  );
  const count = (node: PlanNode): number => {
    const rows = node["Actual Rows"] + (node["Rows Removed by Filter"] ?? 0) + (node["Rows Removed by Index Recheck"] ?? 0);
    const own = node["Relation Name"] === "Notification" ? rows * node["Actual Loops"] : 0;
    return own + (node.Plans ?? []).reduce((sum, child) => sum + count(child), 0);
  };
  return count(row["QUERY PLAN"][0].Plan);
}

describe("settling report alerts (#479)", () => {
  it("reads only report alerts, however many other notifications there are", async () => {
    const [mod, globalMod] = [await makeUser(), await makeUser()];
    const community = await makeCommunity(mod);
    // Handled and waiting reports, each with an urgent alert for both moderators.
    await prisma.$executeRaw`
      INSERT INTO "Report" (id, "reporterId", "communityId", status, "platformStatus")
      SELECT gen_random_uuid(), ${mod.id}::uuid, ${community.id}::uuid, s.status, s.status
      FROM generate_series(1, 1000) AS i,
        LATERAL (SELECT (CASE WHEN i % 50 = 0 THEN 'PENDING' ELSE 'RESOLVED' END)::"ReportStatus" AS status) s`;
    await prisma.$executeRaw`
      INSERT INTO "Notification" (id, "userId", type, "communityId", "reportId", "isRead")
      SELECT gen_random_uuid(), m."userId", 'URGENT_REPORT', m."communityId", r.id, r.status <> 'PENDING'
      FROM "Report" r, (VALUES (${mod.id}::uuid, ${community.id}::uuid), (${globalMod.id}::uuid, NULL)) AS m("userId", "communityId")`;
    await prisma.notification.createMany({
      data: [
        { userId: mod.id, type: "REPORTS", communityId: community.id },
        { userId: globalMod.id, type: "REPORTS" },
      ],
    });
    // Almost every notification is about something else.
    await prisma.$executeRaw`
      INSERT INTO "Notification" (id, "userId", type, "isRead")
      SELECT gen_random_uuid(), ${mod.id}::uuid, 'COMMUNITY_EVENT', i % 2 = 0 FROM generate_series(1, 50000) AS i`;
    await prisma.$executeRawUnsafe(`ANALYZE "Notification", "Report"`);

    const queries = (await sentQueries(() => settleReportAlerts(community.id))).filter((q) => q.text?.includes('"Notification"'));
    const read = [];
    for (const query of queries) read.push(await notificationsRead(query));

    // Two updates for the community, two site-wide, and who still has an alert.
    expect(read).toHaveLength(5);
    // At most the 2,002 report alerts, read ones included.
    expect(Math.max(...read), `notifications read by each query: ${read}`).toBeLessThanOrEqual(2002);
  });
});

describe("hot query indexes (#197)", () => {
  it.each([
    [
      "unread notification badge",
      `SELECT count(*) FROM "Notification" WHERE "userId" = $1::uuid AND "isRead" = false`,
      "Notification_userId_isRead_createdAt_idx",
      realisticNotifications,
    ],
    [
      "comment search (#127)",
      `SELECT id FROM "Comment" WHERE "searchVector" @@ to_tsquery('public.aresocial_search', 'chess:*')`,
      "comment_search_idx",
    ],
    [
      "two-letter people search (#389)",
      `SELECT id FROM "User" u WHERE (search_normalize('ka') <% u."searchText" AND u."searchText" ~ ('(^|[^[:alnum:]])' || search_normalize('ka')))`,
      "user_search_trgm_idx",
    ],
    [
      "home feed, newest first",
      `SELECT id FROM "Post" WHERE status = 'PUBLISHED' AND "isDeleted" = false ORDER BY "createdAt" DESC, id DESC LIMIT 26`,
      "Post_not_deleted_createdAt_id_idx",
      async () => (await realisticPosts()).communityId,
    ],
    [
      "community feed, top",
      `SELECT id FROM "Post" WHERE "communityId" = $1::uuid ORDER BY upvotes DESC, id DESC LIMIT 26`,
      "Post_communityId_upvotes_id_idx",
      async () => (await realisticPosts()).communityId,
    ],
    [
      "profile posts",
      `SELECT id FROM "Post" WHERE "userId" = $1::uuid ORDER BY "createdAt" DESC LIMIT 26`,
      "Post_userId_createdAt_idx",
      async () => (await realisticPosts()).userId,
    ],
    [
      "member count",
      `SELECT count(*) FROM "CommunityMember" WHERE "communityId" = $1::uuid`,
      "CommunityMember_communityId_idx",
      realisticMembers,
    ],
    [
      "who blocked me",
      `SELECT 1 FROM "UserBlock" WHERE "blockedId" = $1::uuid`,
      "UserBlock_blockedId_idx",
      realisticBlocks,
    ],
    [
      "votes on a post (cascade)",
      `SELECT 1 FROM "PostVote" WHERE "postId" = $1::uuid`,
      "PostVote_postId_idx",
      realisticVotes,
    ],
    // No seed for this one or the comment search: no other index fits their condition, so there is no tie.
    [
      "upcoming events",
      `SELECT id FROM "Event" WHERE "communityId" = $1::uuid AND "endTime" > now()`,
      "Event_communityId_endTime_idx",
    ],
    [
      "replies to a comment, oldest first",
      `SELECT id FROM "Comment" WHERE "parentCommentId" = $1::uuid ORDER BY "createdAt", id LIMIT 20`,
      "Comment_parentCommentId_createdAt_id_idx",
      async () => (await realisticComments()).parentId,
    ],
    [
      "a post's top-level comments, oldest first",
      `SELECT id FROM "Comment" WHERE "postId" = $1::uuid AND "parentCommentId" IS NULL ORDER BY "createdAt", id LIMIT 50`,
      "Comment_top_level_idx",
      async () => (await realisticComments()).postId,
    ],
  ] as [string, string, string, (() => Promise<string>)?][])("%s uses an index", async (_name, sql, index, seed) => {
    const id = (await seed?.()) ?? someId;
    const params = sql.includes("$1") ? [id] : [];
    expect(await plan(sql, ...params)).toContain(index);
  });
});
