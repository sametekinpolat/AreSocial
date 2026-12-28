import { AccessibilityInfo, Platform } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { skipToken, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ApiRequestError } from "@aresocial/shared/client";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { PostCard } from "@/components/post/post-card";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { nextVote } from "@/lib/votes";
import { useSession } from "@/providers/session";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { posts: { vote: jest.fn() } } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn(() => ({ status: "signed-in" })) }));
const vote = jest.mocked(api.posts.vote);

describe("nextVote", () => {
  const none = { upvotes: 5, downvotes: 2, myVote: null };
  it("adds, switches and removes like the web's buttons", () => {
    expect(nextVote(none, 1)).toEqual({ upvotes: 6, downvotes: 2, myVote: 1 });
    expect(nextVote(none, -1)).toEqual({ upvotes: 5, downvotes: 3, myVote: -1 });
    expect(nextVote({ upvotes: 6, downvotes: 2, myVote: 1 }, -1)).toEqual({ upvotes: 5, downvotes: 3, myVote: -1 });
    expect(nextVote({ upvotes: 6, downvotes: 2, myVote: 1 }, 1)).toEqual(none);
    expect(nextVote({ upvotes: 5, downvotes: 3, myVote: -1 }, -1)).toEqual(none);
  });
});

const other = makePost({ id: "other" });

/** The same post cached as the feed, a community list and its own page. */
function seed(client: QueryClient, post: FeedPostData) {
  const list: InfiniteData<Page<FeedPostData>> = { pages: [{ items: [other, post], nextCursor: null }], pageParams: [undefined] };
  client.setQueryData(postKeys.feed, list);
  client.setQueryData(postKeys.community("cs_students", "new"), list);
  client.setQueryData(postKeys.post(post.id), post);
}

const cached = (client: QueryClient, id: string) => [
  client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed)!.pages[0].items.find((p) => p.id === id),
  client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.community("cs_students", "new"))!.pages[0].items.find((p) => p.id === id),
  client.getQueryData<FeedPostData>(postKeys.post(id)),
];

/** A card that watches its post in the cache, like the post screen does. */
function CachedCard({ id }: { id: string }) {
  const { data } = useQuery<FeedPostData>({ queryKey: postKeys.post(id), queryFn: skipToken });
  return data ? <PostCard post={data} context="detail" /> : null;
}

describe("voting on a post", () => {
  let client: QueryClient;
  const post = makePost({ id: "p1", upvotes: 5, downvotes: 2, myVote: null });

  beforeEach(() => {
    client = testQueryClient();
    seed(client, post);
    vote.mockReset();
    jest.mocked(router.push).mockClear();
    jest.mocked(useSession).mockReturnValue({ status: "signed-in" } as ReturnType<typeof useSession>);
  });

  const renderCard = () =>
    render(
      <TestProviders client={client}>
        <CachedCard id="p1" />
      </TestProviders>
    );

  it("updates the score at once, everywhere the post is cached, then keeps the server's counts", async () => {
    let finish!: (counts: { upvotes: number; downvotes: number; myVote: 1 | -1 | null }) => void;
    vote.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderCard();

    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    expect(vote).toHaveBeenCalledWith("p1", 1);
    expect(Haptics.impactAsync).toHaveBeenCalled();
    for (const copy of cached(client, "p1")) expect(copy).toMatchObject({ upvotes: 6, myVote: 1 });
    expect(await screen.findByLabelText("Score 4")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Upvote" })).toBeDisabled();

    finish({ upvotes: 9, downvotes: 2, myVote: 1 });
    await waitFor(() => expect(cached(client, "p1")[0]).toMatchObject({ upvotes: 9 }));
    for (const copy of cached(client, "p1")) expect(copy).toMatchObject({ upvotes: 9, myVote: 1 });
    expect(await screen.findByLabelText("Score 7")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Upvote" })).toBeSelected();
    // Untouched posts stay as they were.
    expect(client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed)!.pages[0].items[0]).toBe(other);
  });

  it("removes the vote when the same arrow is tapped again", async () => {
    client.setQueryData(postKeys.post("p1"), { ...post, upvotes: 6, myVote: 1 });
    vote.mockResolvedValue({ upvotes: 5, downvotes: 2, myVote: null });
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    expect(vote).toHaveBeenCalledWith("p1", 0);
    await waitFor(() => expect(cached(client, "p1")[2]).toMatchObject({ upvotes: 5, myVote: null }));
  });

  it.each([
    ["ios", 1],
    ["android", 0], // its live region on the score says it (#447)
  ] as const)("announces the new score on %s %i time(s)", async (os, times) => {
    const platform = jest.replaceProperty(Platform, "OS", os);
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mockClear();
    vote.mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    const score = await screen.findByLabelText("Score 4");
    expect(score).toHaveProp("accessibilityLiveRegion", "polite");
    expect(announce).toHaveBeenCalledTimes(times);
    platform.restore();
  });

  it("puts the counts back and shows why when the vote fails", async () => {
    vote.mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Downvote" }));
    expect(await screen.findByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    for (const copy of cached(client, "p1")) expect(copy).toMatchObject({ upvotes: 5, downvotes: 2, myVote: null });
    expect(screen.getByLabelText("Score 3")).toBeOnTheScreen();
  });

  it("asks guests to log in instead of voting", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(vote).not.toHaveBeenCalled();
    for (const copy of cached(client, "p1")) expect(copy).toMatchObject({ upvotes: 5, myVote: null });
  });
});
