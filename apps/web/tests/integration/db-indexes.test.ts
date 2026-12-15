import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { makeUser } from "./factories";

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
      "home feed, newest first",
      `SELECT id FROM "Post" WHERE status = 'PUBLISHED' AND "isDeleted" = false ORDER BY "createdAt" DESC, id DESC LIMIT 26`,
      "Post_visible_createdAt_id_idx",
    ],
    [
      "community feed, top",
      `SELECT id FROM "Post" WHERE "communityId" = $1::uuid ORDER BY upvotes DESC, id DESC LIMIT 26`,
      "Post_communityId_upvotes_id_idx",
    ],
    [
      "profile posts",
      `SELECT id FROM "Post" WHERE "userId" = $1::uuid ORDER BY "createdAt" DESC LIMIT 26`,
      "Post_userId_createdAt_idx",
    ],
    [
      "member count",
      `SELECT count(*) FROM "CommunityMember" WHERE "communityId" = $1::uuid`,
      "CommunityMember_communityId_idx",
    ],
    ["who blocked me", `SELECT 1 FROM "UserBlock" WHERE "blockedId" = $1::uuid`, "UserBlock_blockedId_idx"],
    ["votes on a post (cascade)", `SELECT 1 FROM "PostVote" WHERE "postId" = $1::uuid`, "PostVote_postId_idx"],
    [
      "upcoming events",
      `SELECT id FROM "Event" WHERE "communityId" = $1::uuid AND "endTime" > now()`,
      "Event_communityId_endTime_idx",
    ],
    [
      "replies to a comment, oldest first",
      `SELECT id FROM "Comment" WHERE "parentCommentId" = $1::uuid ORDER BY "createdAt", id LIMIT 20`,
      "Comment_parentCommentId_createdAt_id_idx",
    ],
    [
      "a post's top-level comments, oldest first",
      `SELECT id FROM "Comment" WHERE "postId" = $1::uuid AND "parentCommentId" IS NULL ORDER BY "createdAt", id LIMIT 50`,
      "Comment_top_level_idx",
    ],
  ] as [string, string, string, (() => Promise<string>)?][])("%s uses an index", async (_name, sql, index, seed) => {
    const id = (await seed?.()) ?? someId;
    const params = sql.includes("$1") ? [id] : [];
    expect(await plan(sql, ...params)).toContain(index);
  });
});
