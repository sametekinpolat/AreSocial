import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { CommunitySearchHit, PostSearchHit, SearchResponse, SearchSuggestionsResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import type { FeedPostData } from "@aresocial/shared/posts";
import SearchScreen from "@/app/(app)/search";
import { setCachedMembership } from "@/hooks/use-communities";
import { useDeletePost, useEditPost } from "@/hooks/use-composer";
import { setCachedRsvp } from "@/hooks/use-events";
import { findLoadedPost, patchCachedPost, postKeys } from "@/hooks/use-posts";
import { useVotePost } from "@/hooks/use-vote";
import { api } from "@/lib/api";
import { recentSearchesKey } from "@/lib/recent-searches";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** Search results follow what you do to a post or community (#427), there and on other screens. */

const mockParams: Record<string, string | undefined> = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setParams: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/uploads", () => ({ uploader: { upload: jest.fn() } }));
jest.mock("@/lib/api", () => ({
  api: {
    search: { run: jest.fn(), suggestions: jest.fn() },
    posts: { vote: jest.fn(), save: jest.fn(), edit: jest.fn(), delete: jest.fn() },
    events: { rsvp: jest.fn() },
    communities: { setMembership: jest.fn() },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const mocked = jest.mocked(api);
const OFFLINE = "Can't reach AreSocial. Check your connection and try again.";
const offline = () => new ApiRequestError("NETWORK", "offline", 0);
/** The results list renders after the query and the recent-search read settle. */
const SLOW = { timeout: 5000 };

const event = {
  id: "e1",
  startTime: new Date(Date.now() + 86_400_000).toISOString(),
  endTime: new Date(Date.now() + 90_000_000).toISOString(),
  participantCount: 4,
  isParticipating: false,
};
const hit = (overrides: Partial<FeedPostData> = {}): PostSearchHit => ({
  ...makePost({ id: "p1", title: "Exam tips", ...overrides }),
  highlight: { title: [{ text: "Exam tips", match: true }], snippet: null },
});
const club = (overrides: Partial<CommunitySearchHit> = {}): CommunitySearchHit => ({
  id: "c1",
  name: "chess",
  description: null,
  isNsfw: false,
  memberCount: 10,
  postCount: 0,
  createdAt: "2026-11-01T10:00:00.000Z",
  joined: false,
  owned: false,
  ...overrides,
});
const results = (overrides: Partial<SearchResponse> = {}) =>
  ({
    query: "tips",
    sort: "relevance",
    counts: { posts: 3, comments: 2, communities: 1, users: 0 },
    community: null,
    operators: [],
    type: "posts",
    items: [hit()],
    total: 3,
    page: 1,
    pageCount: 1,
    ...overrides,
  }) as SearchResponse;

type Results = InfiniteData<SearchResponse>;
const keyOf = (q: string, type = "posts", sort = "relevance", community = "") => ["search", "results", q, type, sort, community];
const pages = (...list: SearchResponse[]): Results => ({ pages: list, pageParams: list.map((_, i) => i + 1) });
const cached = (key: unknown[]) => client.getQueryData<Results>(key)!;
const items = <T,>(key: unknown[]) => cached(key).pages.flatMap((p) => p.items as T[]);

let client: QueryClient;
const Wrapper = ({ children }: { children: React.ReactNode }) => <TestProviders client={client}>{children}</TestProviders>;

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  mockParams.q = "tips";
});

describe("on the results screen", () => {
  const open = async (response: SearchResponse, text = "Exam tips") => {
    mocked.search.run.mockResolvedValue(response);
    await render(<SearchScreen />, { wrapper: Wrapper });
    await screen.findByText(text, {}, SLOW);
  };

  it("a vote shows at once and can be taken back", async () => {
    mocked.posts.vote.mockImplementation(async (_id, value) => ({ upvotes: value ? 13 : 12, downvotes: 2, myVote: value || null }) as never);
    await open(results());
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    expect(await screen.findByLabelText("Score 11")).toBeOnTheScreen();
    await waitFor(() => expect(client.isMutating()).toBe(0));

    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    expect(await screen.findByLabelText("Score 10")).toBeOnTheScreen();
    expect(mocked.posts.vote.mock.calls).toEqual([["p1", 1], ["p1", 0]]);
    expect(mocked.search.run).toHaveBeenCalledTimes(1);
  });

  it("a failed second vote keeps the first one, here and in the feed", async () => {
    client.setQueryData(postKeys.homeFeed("new"), { pages: [{ items: [makePost({ id: "p1" })], nextCursor: null }], pageParams: [[]] });
    mocked.posts.vote.mockResolvedValueOnce({ upvotes: 13, downvotes: 2, myVote: 1 } as never).mockRejectedValueOnce(offline());
    await open(results());
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    await fireEvent.press(screen.getByRole("button", { name: "Upvote" }));

    expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
    expect(await screen.findByLabelText("Score 11")).toBeOnTheScreen();
    expect(findLoadedPost(client, "p1")).toMatchObject({ upvotes: 13, myVote: 1 });
  });

  it("a second tap before the first vote is drawn takes it back, and a failure keeps the first", async () => {
    const post = makePost({ id: "p1" });
    client.setQueryData(postKeys.homeFeed("new"), { pages: [{ items: [post], nextCursor: null }], pageParams: [[]] });
    let arrive!: () => void;
    mocked.posts.vote
      .mockImplementationOnce(() => new Promise((resolve) => (arrive = () => resolve({ upvotes: 13, downvotes: 2, myVote: 1 } as never))))
      .mockRejectedValueOnce(offline());
    const { result } = await renderHook(() => useVotePost(post), { wrapper: Wrapper });
    // As the button has it until the card is drawn again.
    const { vote } = result.current;
    await act(async () => {
      vote(1);
      // Nothing while the first is on its way.
      vote(1);
    });
    expect(mocked.posts.vote.mock.calls).toEqual([["p1", 1]]);
    await act(async () => arrive());
    await waitFor(() => expect(client.isMutating()).toBe(0));

    await act(async () => vote(1));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(mocked.posts.vote.mock.calls).toEqual([["p1", 1], ["p1", 0]]);
    expect(findLoadedPost(client, "p1")).toMatchObject({ upvotes: 13, myVote: 1 });
  });

  it("saving shows at once and can be undone", async () => {
    mocked.posts.save.mockImplementation(async (_id, saved) => ({ saved }) as never);
    await open(results());
    await fireEvent.press(screen.getByRole("button", { name: "Save post" }));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    await fireEvent.press(await screen.findByRole("button", { name: "Unsave post" }));
    expect(await screen.findByRole("button", { name: "Save post" })).toBeOnTheScreen();
    expect(mocked.posts.save.mock.calls).toEqual([["p1", true], ["p1", false]]);
  });

  it("an RSVP shows at once and can be undone", async () => {
    mocked.events.rsvp.mockImplementation(async (_id, going) => ({ going, participantCount: going ? 5 : 4 }) as never);
    await open(results({ items: [hit({ event })] } as Partial<SearchResponse>));
    await fireEvent.press(screen.getByRole("button", { name: "RSVP" }));
    await waitFor(() => expect(client.isMutating()).toBe(0));
    await fireEvent.press(await screen.findByRole("button", { name: "Going. Tap to cancel your RSVP" }));
    expect(await screen.findByRole("button", { name: "RSVP" })).toBeOnTheScreen();
    expect(mocked.events.rsvp.mock.calls).toEqual([["e1", true], ["e1", false]]);
  });

  describe("joining", () => {
    const communities = results({ type: "communities", items: [club()], total: 1 } as Partial<SearchResponse>);
    beforeEach(() => {
      mockParams.type = "communities";
    });

    it("shows Joined with the new member count", async () => {
      mocked.communities.setMembership.mockResolvedValue({ isMember: true, memberCount: 11 });
      await open(communities, "c/chess");
      await fireEvent.press(screen.getByRole("button", { name: "Join c/chess" }));
      expect(await screen.findByText("Joined")).toBeOnTheScreen();
      expect(screen.getByText("11 members")).toBeOnTheScreen();
    });

    it("goes back when it fails", async () => {
      mocked.communities.setMembership.mockRejectedValue(offline());
      await open(communities, "c/chess");
      await fireEvent.press(screen.getByRole("button", { name: "Join c/chess" }));
      expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Join c/chess" })).toBeOnTheScreen();
      expect(screen.getByText("10 members")).toBeOnTheScreen();
    });
  });
});

describe("after something you did elsewhere", () => {
  const other = hit({ id: "p2", title: "Other" });

  it("changes the post on every page of every search, and keeps its highlight", async () => {
    client.setQueryData(keyOf("tips"), pages(results({ items: [other] } as Partial<SearchResponse>), results({ page: 2 })));
    client.setQueryData(keyOf("exam", "posts", "new"), pages(results()));
    const untouched = cached(keyOf("tips")).pages[0];
    mocked.posts.edit.mockResolvedValue(makePost({ id: "p1", title: "New title" }) as never);
    const { result } = await renderHook(() => useEditPost("p1"), { wrapper: Wrapper });
    await act(async () => void (await result.current.mutateAsync({ title: "New title" } as never)));

    for (const key of [keyOf("tips"), keyOf("exam", "posts", "new")]) {
      expect(items<PostSearchHit>(key).find((p) => p.id === "p1")).toMatchObject({ title: "New title", highlight: hit().highlight });
    }
    // Pages without the post stay the same object, so their cards aren't drawn again.
    expect(cached(keyOf("tips")).pages[0]).toBe(untouched);
  });

  it("follows RSVPs and membership, whatever the case of the name", () => {
    client.setQueryData(keyOf("tips"), pages(results({ items: [hit({ event }), other] } as Partial<SearchResponse>)));
    client.setQueryData(keyOf("chess", "communities"), pages(results({ type: "communities", items: [club()] } as Partial<SearchResponse>)));
    setCachedRsvp(client, "e1", { going: true, participantCount: 5 });
    setCachedMembership(client, "Chess", { isMember: true, memberCount: 11 });
    expect(items<PostSearchHit>(keyOf("tips"))[0].event).toMatchObject({ isParticipating: true, participantCount: 5 });
    expect(items<CommunitySearchHit>(keyOf("chess", "communities"))).toEqual([club({ joined: true, memberCount: 11 })]);
  });

  it("a deleted post leaves the results, and each tab of that search counts one less", async () => {
    client.setQueryData(keyOf("tips"), pages(results({ items: [other] } as Partial<SearchResponse>), results({ page: 2 })));
    client.setQueryData(keyOf("tips", "comments"), pages(results({ type: "comments", items: [], total: 2 } as Partial<SearchResponse>)));
    client.setQueryData(keyOf("else"), pages(results({ items: [other] } as Partial<SearchResponse>)));
    mocked.posts.delete.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useDeletePost(), { wrapper: Wrapper });
    await act(async () => void (await result.current.mutateAsync("p1")));

    expect(items<PostSearchHit>(keyOf("tips")).map((p) => p.id)).toEqual(["p2"]);
    expect(cached(keyOf("tips")).pages[0]).toMatchObject({ total: 2, counts: { posts: 2, comments: 2 } });
    expect(cached(keyOf("tips", "comments")).pages[0]).toMatchObject({ total: 2, counts: { posts: 2 } });
    expect(cached(keyOf("else")).pages[0]).toMatchObject({ total: 3, counts: { posts: 3 } });
  });

  it("leaves a count the server stopped at alone (200+)", async () => {
    const more = { posts: true, comments: false, communities: false, users: false };
    client.setQueryData(keyOf("tips"), pages(results({ more, total: 200, counts: { posts: 200, comments: 0, communities: 0, users: 0 } })));
    mocked.posts.delete.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useDeletePost(), { wrapper: Wrapper });
    await act(async () => void (await result.current.mutateAsync("p1")));
    expect(cached(keyOf("tips")).pages[0]).toMatchObject({ items: [], total: 200, counts: { posts: 200 } });
  });

  it("doesn't touch comments, people, suggestions or recent searches", () => {
    const rest = {
      comments: pages(results({ type: "comments", items: [{ id: "p1" }] } as unknown as Partial<SearchResponse>)),
      users: pages(results({ type: "users", items: [{ id: "p1" }] } as unknown as Partial<SearchResponse>)),
    };
    const suggestions = { communities: [], users: [], posts: [] } satisfies SearchSuggestionsResponse;
    client.setQueryData(keyOf("tips", "comments"), rest.comments);
    client.setQueryData(keyOf("tips", "users"), rest.users);
    client.setQueryData(["search", "suggestions", "tips", ""], suggestions);
    client.setQueryData(recentSearchesKey, ["tips"]);
    patchCachedPost(client, "p1", (post) => ({ ...post, commentCount: 9 }));
    setCachedMembership(client, "chess", { isMember: true, memberCount: 11 });
    expect(cached(keyOf("tips", "comments"))).toEqual(rest.comments);
    expect(cached(keyOf("tips", "users"))).toEqual(rest.users);
    expect(client.getQueryData(["search", "suggestions", "tips", ""])).toBe(suggestions);
    expect(client.getQueryData(recentSearchesKey)).toEqual(["tips"]);
  });

  it("opens a post at once from the results", () => {
    client.setQueryData(keyOf("tips"), pages(results()));
    expect(findLoadedPost(client, "p1")?.title).toBe("Exam tips");
    expect(findLoadedPost(client, "p9")).toBeUndefined();
  });
});
