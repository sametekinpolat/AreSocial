import { describe, expect, it, vi } from "vitest";
import { encodeCursor } from "@/lib/pagination";
import { getPostComments } from "@/lib/services/comments";
import { listCommunitiesPage } from "@/lib/services/communities";
import { getConversation, listConversations, sendMessage } from "@/lib/services/messages";
import { getCommunityPostsPage, getHomeFeedPage, getUserPostsPage } from "@/lib/services/posts";
import { getSavedCommentsPage, getSavedPostsPage } from "@/lib/services/saved";
import { getProfileCommentsPage } from "@/lib/services/users";
import { loadCommentsAction } from "@/actions/comments";
import { loadConversationAction, loadInboxAction } from "@/actions/messages";
import { GET as commentsRoute } from "@/app/api/v1/posts/[id]/comments/route";
import { ctx, errorCode, request } from "./api-helpers";
import { expectFail, expectOk, makeCommunity, makePost, makeUser } from "./factories";

/** Every list refuses a cursor of its own whose value it can't be ordered by (#359). */

const browser = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@/auth", () => ({ auth: async () => (browser.userId ? { user: { id: browser.userId } } : null) }));

const ID = "ffffffff-ffff-4fff-bfff-ffffffffffff";
const DATE = new Date().toISOString();
const GOOD = { date: DATE, count: 5, "score-date": `5|${DATE}` };
const BAD = {
  date: ["soon", 5, "0000-01-01T00:00:00.000Z", `5|${DATE}`],
  count: ["5", 2_147_483_648, DATE],
  "score-date": ["soon", 5, DATE, `x|${DATE}`, "5|soon", `2147483648|${DATE}`],
};
const cursor = (scope: string, value: string | number) => encodeCursor({ scope, value, id: ID });

async function setup() {
  const [user, other] = await Promise.all([makeUser(), makeUser()]);
  const community = await makeCommunity(user);
  const post = await makePost(user, community);
  const { message } = expectOk(await sendMessage(user.id, other.id, "Hello"));
  return { user, community, post, conversationId: message.conversationId };
}

describe("cursor values", () => {
  it("are checked by every list", async () => {
    const { user, community, post, conversationId } = await setup();
    type Load = (raw: string) => Promise<Parameters<typeof expectOk>[0]>;
    const lists: [scope: string, kind: keyof typeof GOOD, load: Load][] = [
      ["home", "date", (c) => getHomeFeedPage(null, c)],
      ["home:top", "count", (c) => getHomeFeedPage(null, c, "top")],
      ["home:events", "date", (c) => getHomeFeedPage(null, c, "events")],
      [`user:${user.id}`, "date", (c) => getUserPostsPage(user.id, null, c)],
      [`community:${community.id}:new`, "date", (c) => getCommunityPostsPage(community.id, "new", null, c)],
      [`community:${community.id}:top`, "count", (c) => getCommunityPostsPage(community.id, "top", null, c)],
      [`community:${community.id}:controversial`, "count", (c) => getCommunityPostsPage(community.id, "controversial", null, c)],
      ["communities:new", "date", (c) => listCommunitiesPage(null, "new", c)],
      ["communities:popular", "count", (c) => listCommunitiesPage(null, "popular", c)],
      [`user-comments:${user.id}`, "date", (c) => getProfileCommentsPage(user.username!, null, c)],
      [`saved-posts:${user.id}`, "date", (c) => getSavedPostsPage(user.id, c)],
      [`saved-comments:${user.id}`, "date", (c) => getSavedCommentsPage(user.id, c)],
      ["inbox", "date", (c) => listConversations(user.id, c)],
      ["messages", "date", (c) => getConversation(user.id, conversationId, c)],
      [`comments:${post.id}:best`, "score-date", (c) => getPostComments(post.id, null, { sort: "best", cursor: c })],
      [`comments:${post.id}:new`, "date", (c) => getPostComments(post.id, null, { sort: "new", cursor: c })],
      [`comments:${post.id}:old`, "date", (c) => getPostComments(post.id, null, { sort: "old", cursor: c })],
    ];
    for (const [scope, kind, load] of lists) {
      // The same cursor with a real value works, so it's the value that is refused.
      expectOk(await load(cursor(scope, GOOD[kind])));
      for (const value of BAD[kind]) expectFail(await load(cursor(scope, value)), "INVALID");
    }
  });

  it("get an error message, not a failure, through the API and the web actions", async () => {
    const { user, post, conversationId } = await setup();
    browser.userId = user.id;
    const invalid = "That page link is not valid.";
    expect(await loadInboxAction(cursor("inbox", "soon"))).toEqual({ ok: false, error: invalid });
    expect(await loadConversationAction(conversationId, cursor("messages", "soon"))).toEqual({ ok: false, error: invalid });
    for (const sort of ["best", "new", "old"] as const) {
      const bad = cursor(`comments:${post.id}:${sort}`, "soon");
      expect(await loadCommentsAction(post.id, sort, bad)).toEqual({ error: invalid });
      const response = await commentsRoute(request(`/api/v1/posts/${post.id}/comments`, { query: { sort, cursor: bad } }), ctx({ id: post.id }));
      expect(await errorCode(response, 400)).toBe("INVALID");
    }
  });
});
