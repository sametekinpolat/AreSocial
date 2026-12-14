import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { setCommunityOpen } from "@/lib/services/moderation";
import { createPost, deletePost, getPost, setPostVote, updatePost, votePost } from "@/lib/services/posts";
import { createComment, deleteComment, editComment, setCommentVote, voteComment } from "@/lib/services/comments";
import {
  getCommunityOverview,
  getUserCommunities,
  joinCommunity,
  leaveCommunity,
  listCommunitiesPage,
  respondToInvite,
  sendInvite,
  setMembership,
} from "@/lib/services/communities";
import { createEvent, setRsvp, toggleRsvp } from "@/lib/services/events";
import { setPostSaved } from "@/lib/services/saved";
import { COMMUNITY_CLOSED_MESSAGE } from "@/lib/services/community-access";
import { expectFail, expectOk, hoursFromNow, join, makeComment, makeCommunity, makePost, makeUser } from "./factories";

/** A community with a post, a comment and an event, closed by its owner afterwards (#196). */
async function closedCommunity() {
  const owner = await makeUser();
  const member = await makeUser();
  const outsider = await makeUser();
  const community = await makeCommunity(owner);
  await join(member, community);
  const post = await makePost(member, community);
  const comment = await makeComment(member, post);
  const { eventId } = expectOk(
    await createEvent(owner.id, {
      communityId: community.id,
      communityName: community.name,
      title: "Study night",
      description: "",
      startTime: hoursFromNow(24),
      endTime: hoursFromNow(26),
    })
  );
  // An invite sent while it was open, answered after it closed.
  await sendInvite(member.id, { communityId: community.id, communityName: community.name, inviteeUsername: outsider.username });
  const invite = await prisma.communityInvite.findFirstOrThrow({ where: { inviteeId: outsider.id } });

  expectOk(await setCommunityOpen(owner.id, community.id, false, "archived"));
  return { owner, member, outsider, community, post, comment, eventId, invite };
}

const closed = { ok: false, code: "FORBIDDEN", error: COMMUNITY_CLOSED_MESSAGE };

describe("closed communities are read-only (#196)", () => {
  it("refuses new posts and edits, but the author can still delete", async () => {
    const { member, community, post } = await closedCommunity();

    expect(await createPost(member.id, { title: "One more", body: "", communityId: community.id })).toMatchObject(closed);
    expect(await updatePost(member.id, post.id, { title: "Edited", body: "" })).toMatchObject(closed);
    expect(await getPost(post.id, member.id)).not.toBeNull();
    expectOk(await deletePost(member.id, post.id));
  });

  it("refuses comments, comment edits and all votes; deleting and saving still work", async () => {
    const { owner, member, post, comment } = await closedCommunity();

    expect(await createComment(owner.id, { postId: post.id, body: "Late reply" })).toMatchObject(closed);
    expect(await createComment(owner.id, { postId: post.id, body: "Reply", parentCommentId: comment.id })).toMatchObject(closed);
    expect(await editComment(member.id, comment.id, "Edited")).toMatchObject(closed);
    expect(await votePost(owner.id, post.id, 1)).toMatchObject(closed);
    expect(await setPostVote(owner.id, post.id, 1)).toMatchObject(closed);
    expect(await voteComment(owner.id, comment.id, -1)).toMatchObject(closed);
    expect(await setCommentVote(owner.id, comment.id, -1)).toMatchObject(closed);
    expect((await prisma.post.findUniqueOrThrow({ where: { id: post.id } })).upvotes).toBe(1);

    expectOk(await setPostSaved(owner.id, post.id, true));
    expectOk(await deleteComment(member.id, comment.id));
  });

  it("refuses joining in every way, but members can leave", async () => {
    const { member, outsider, community, invite } = await closedCommunity();

    expect(await joinCommunity(outsider.id, community.id)).toMatchObject(closed);
    expect(await setMembership(outsider.id, community.id, true)).toMatchObject(closed);
    expect(await respondToInvite(outsider.id, invite.id, true)).toMatchObject(closed);
    expect(await prisma.communityMember.count({ where: { userId: outsider.id } })).toBe(0);
    // Declining is still fine.
    expectOk(await respondToInvite(outsider.id, invite.id, false));

    expect(
      await sendInvite(member.id, { communityId: community.id, communityName: community.name, inviteeUsername: (await makeUser()).username })
    ).toMatchObject(closed);

    // Already a member: the API's set-not-toggle answer stays safe to retry.
    expectOk(await setMembership(member.id, community.id, true));
    expectOk(await leaveCommunity(member.id, community.id));
  });

  it("refuses new events and RSVPs", async () => {
    const { owner, member, community, eventId } = await closedCommunity();

    expect(
      await createEvent(owner.id, {
        communityId: community.id,
        communityName: community.name,
        title: "Another",
        description: "",
        startTime: hoursFromNow(48),
        endTime: hoursFromNow(50),
      })
    ).toMatchObject(closed);
    expect(await toggleRsvp(member.id, eventId)).toMatchObject(closed);
    expect(await setRsvp(member.id, eventId, true)).toMatchObject(closed);
    expect(await prisma.eventParticipant.count()).toBe(0);
  });

  it("tells clients it is closed and leaves it out of the composer's picker", async () => {
    const { owner, member, community } = await closedCommunity();

    expect((await getCommunityOverview(community.name, member.id))?.community.isClosed).toBe(true);
    expect(expectOk(await listCommunitiesPage(null)).items.find((c) => c.id === community.id)?.isClosed).toBe(true);
    expect(await getUserCommunities(member.id)).toEqual([{ id: community.id, name: community.name }]);
    expect(await getUserCommunities(member.id, undefined, { postable: true })).toEqual([]);

    // Reopening puts everything back.
    expectOk(await setCommunityOpen(owner.id, community.id, true));
    expectOk(await createPost(member.id, { title: "We're back", body: "", communityId: community.id }));
    expect(await getUserCommunities(member.id, undefined, { postable: true })).toHaveLength(1);
  });
});
