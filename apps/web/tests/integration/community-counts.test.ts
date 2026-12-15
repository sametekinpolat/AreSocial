import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { DIRECTORY_PAGE_SIZE, joinCommunity, leaveCommunity, listCommunitiesPage, respondToInvite, sendInvite, setMembership } from "@/lib/services/communities";
import { deletePost } from "@/lib/services/posts";
import { removePost } from "@/lib/services/moderation";
import { GET as listRoute } from "@/app/api/v1/communities/route";
import type { CommunitiesResponse } from "@aresocial/shared/api";
import { expectFail, expectOk, makeCommunity, makePost, makeUser } from "./factories";
import { ctx, json, request } from "./api-helpers";

const counts = (id: string) =>
  prisma.community.findUniqueOrThrow({ where: { id }, select: { memberCount: true, postCount: true } });

describe("community member and post counts (#207)", () => {
  it("follows joins, leaves, invites and deleted users", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    expect(await counts(community.id)).toEqual({ memberCount: 1, postCount: 0 });

    const a = await makeUser();
    const b = await makeUser();
    const c = await makeUser();
    expectOk(await joinCommunity(a.id, community.id));
    expectOk(await setMembership(b.id, community.id, true));
    expectOk(await setMembership(b.id, community.id, true)); // a retry doesn't count twice
    await sendInvite(owner.id, { communityId: community.id, communityName: community.name, inviteeUsername: c.username });
    const invite = await prisma.communityInvite.findFirstOrThrow();
    expectOk(await respondToInvite(c.id, invite.id, true));
    expect((await counts(community.id)).memberCount).toBe(4);

    expectOk(await leaveCommunity(a.id, community.id));
    expectOk(await setMembership(b.id, community.id, false));
    expect((await counts(community.id)).memberCount).toBe(2);

    // Cascades count too.
    await prisma.user.delete({ where: { id: c.id } });
    expect((await counts(community.id)).memberCount).toBe(1);
    expect((await counts(community.id)).memberCount).toBe(await prisma.communityMember.count({ where: { communityId: community.id } }));
  });

  it("counts visible posts only: deleted and removed ones drop out, restored ones come back", async () => {
    const owner = await makeUser();
    const community = await makeCommunity(owner);
    const first = await makePost(owner, community);
    const second = await makePost(owner, community);
    await makePost(owner, community);
    expect((await counts(community.id)).postCount).toBe(3);

    expectOk(await deletePost(owner.id, first.id));
    expect((await counts(community.id)).postCount).toBe(2);

    expectOk(await removePost(owner.id, second.id, community.id, "spam"));
    expect((await counts(community.id)).postCount).toBe(1);
    // Put back (no service does this yet; the trigger handles it anyway).
    await prisma.post.update({ where: { id: second.id }, data: { status: "PUBLISHED", isDeleted: false } });
    expect((await counts(community.id)).postCount).toBe(2);

    await prisma.post.delete({ where: { id: second.id } });
    expect((await counts(community.id)).postCount).toBe(1);
  });
});

describe("the community directory (#207)", () => {
  async function seed(n: number) {
    const owner = await makeUser();
    const communities = [];
    for (let i = 0; i < n; i++) communities.push(await makeCommunity(owner, `dir_${String(i).padStart(3, "0")}`));
    return { owner, communities };
  }

  it("pages newest first without gaps or repeats", async () => {
    await seed(DIRECTORY_PAGE_SIZE + 5);
    const first = expectOk(await listCommunitiesPage(null, "new"));
    expect(first.items).toHaveLength(DIRECTORY_PAGE_SIZE);
    expect(first.nextCursor).not.toBeNull();
    const second = expectOk(await listCommunitiesPage(null, "new", first.nextCursor));
    expect(second.items).toHaveLength(5);
    expect(second.nextCursor).toBeNull();

    const ids = [...first.items, ...second.items].map((c) => c.id);
    expect(new Set(ids).size).toBe(DIRECTORY_PAGE_SIZE + 5);
    const times = [...first.items, ...second.items].map((c) => c.createdAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  it("orders by members for Popular, and refuses a cursor from the other order", async () => {
    const { communities } = await seed(3);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2 * i + 1; j++) expectOk(await joinCommunity((await makeUser()).id, communities[i].id));
    }
    const viewer = await makeUser();
    expectOk(await joinCommunity(viewer.id, communities[1].id));

    const popular = expectOk(await listCommunitiesPage(viewer.id, "popular"));
    expect(popular.items.map((c) => [c.name, c.memberCount])).toEqual([
      ["dir_002", 6],
      ["dir_001", 5],
      ["dir_000", 2],
    ]);
    expect(popular.items.map((c) => c.isMember)).toEqual([false, true, false]);

    const newest = expectOk(await listCommunitiesPage(null, "new"));
    expect(newest.nextCursor).toBeNull();
    const cursor = Buffer.from(JSON.stringify({ s: "communities:new", v: new Date().toISOString(), id: communities[0].id })).toString("base64url");
    expectFail(await listCommunitiesPage(null, "popular", cursor), "INVALID");
  });

  it("GET /api/v1/communities takes ?sort= and ?cursor= and answers nextCursor", async () => {
    await seed(DIRECTORY_PAGE_SIZE + 1);
    const page = await json<CommunitiesResponse>(await listRoute(request("/api/v1/communities?sort=popular"), ctx()), 200);
    expect(page.communities).toHaveLength(DIRECTORY_PAGE_SIZE);
    expect(page.nextCursor).toEqual(expect.any(String));

    const next = await json<CommunitiesResponse>(
      await listRoute(request(`/api/v1/communities?sort=popular&cursor=${page.nextCursor}`), ctx()),
      200
    );
    expect(next).toMatchObject({ communities: [expect.objectContaining({ postCount: 0, memberCount: 1 })], nextCursor: null });

    expect((await listRoute(request("/api/v1/communities?sort=oldest"), ctx())).status).toBe(400);
  });
});
