import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react-native";
import { ApiRequestError } from "@aresocial/shared/client";
import { PostList } from "@/components/post/post-list";
import { itemType } from "@/components/post/post-list";
import { flattenPages, MAX_LIST_PAGES, nextCursor, postKeys, refreshFromTop, useFeed } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";
import { makePost } from "./fixtures";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { feed: jest.fn() } }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-out" }) }));
const feed = jest.mocked(api.feed);

const page1 = { items: [makePost({ id: "a", title: "First" }), makePost({ id: "b", title: "Second" })], nextCursor: "c1" };
/**
 * Like a screen, read `data` while rendering: TanStack Query re-renders only
 * for the result fields a component has read.
 */
const useFeedForTest = () => {
  const query = useFeed("new");
  void query.data;
  return query;
};

const page2 = { items: [makePost({ id: "b", title: "Second" }), makePost({ id: "c", title: "Third" })], nextCursor: null };

// One query cache per test, shared by every render in it.
let client: QueryClient;
function wrapper({ children }: { children: React.ReactNode }) {
  return <TestProviders client={client}>{children}</TestProviders>;
}

function Feed() {
  return <PostList query={useFeed("new")} queryKey={postKeys.homeFeed("new")} context="feed" empty={{ icon: Sparkles, title: "It's quiet in here", description: "Nothing yet." }} />;
}

describe("nextCursor", () => {
  const page = (cursor: string | null) => ({ items: [], nextCursor: cursor });
  it("follows new cursors and stops at the end or at one already loaded", () => {
    expect(nextCursor(page("c2"), [], "c1", [undefined, "c1"])).toBe("c2");
    expect(nextCursor(page(null), [], "c1", [undefined, "c1"])).toBeUndefined();
    expect(nextCursor(page("c1"), [], "c1", [undefined, "c1"])).toBeUndefined();
    expect(nextCursor(page("c1"), [], "c2", [undefined, "c1", "c2"])).toBeUndefined();
  });
});

describe("feed paging", () => {
  beforeEach(() => {
    feed.mockReset();
    client = testQueryClient();
  });

  it("follows the cursor to the next page, without repeating posts", async () => {
    feed.mockImplementation(async (_sort, cursor) => (cursor === "c1" ? page2 : page1));
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => void (await result.current.fetchNextPage()));
    expect(feed).toHaveBeenLastCalledWith("new", "c1");
    await waitFor(() => expect(flattenPages(result.current.data).map((p) => p.title)).toEqual(["First", "Second", "Third"]));
    expect(result.current.hasNextPage).toBe(false);
  });

  it("keeps at most MAX_LIST_PAGES pages and can load dropped ones again (#209)", async () => {
    const pageAt = (cursor: string | undefined) => {
      const n = cursor ? Number(cursor.slice(1)) : 0;
      return { items: [makePost({ id: `p${n}`, title: `Post ${n}` })], nextCursor: `c${n + 1}` };
    };
    feed.mockImplementation(async (_sort, cursor) => pageAt(cursor));
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    for (let i = 0; i < MAX_LIST_PAGES + 2; i++) {
      await act(async () => void (await result.current.fetchNextPage()));
      expect(feed).toHaveBeenLastCalledWith("new", `c${i + 1}`);
      // Wait for the render that shows the new page: the fetch can finish a
      // render before `result.current` has it, and reading the list then
      // sees the previous pages (a flaky failure on CI).
      await waitFor(() => expect(flattenPages(result.current.data).at(-1)?.title).toBe(`Post ${i + 1}`));
    }

    expect(result.current.data?.pages).toHaveLength(MAX_LIST_PAGES);
    const titles = flattenPages(result.current.data).map((p) => p.title);
    expect(titles[0]).toBe("Post 3");
    expect(titles.at(-1)).toBe(`Post ${MAX_LIST_PAGES + 2}`);

    // Scrolling back up loads the page above the first kept one.
    expect(result.current.hasPreviousPage).toBe(true);
    await act(async () => void (await result.current.fetchPreviousPage()));
    expect(feed).toHaveBeenLastCalledWith("new", "c2");
    await waitFor(() => expect(flattenPages(result.current.data)[0].title).toBe("Post 2"));
    expect(result.current.data?.pages).toHaveLength(MAX_LIST_PAGES);
  });

  it("pull to refresh asks for the top page once, however many pages are loaded (#209)", async () => {
    feed.mockImplementation(async (_sort, cursor) => (cursor === "c1" ? { ...page2, nextCursor: "c2" } : cursor === "c2" ? { items: [], nextCursor: null } : page1));
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    for (const pages of [2, 3]) {
      await act(async () => void (await result.current.fetchNextPage()));
      await waitFor(() => expect(result.current.data?.pages).toHaveLength(pages));
    }
    feed.mockClear();
    feed.mockResolvedValue({ items: [makePost({ id: "n", title: "Newest" }), ...page1.items], nextCursor: "c1" });

    await act(async () => void (await refreshFromTop(client, postKeys.homeFeed("new"))));
    expect(feed).toHaveBeenCalledTimes(1);
    expect(feed).toHaveBeenCalledWith("new", undefined);
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
    expect(flattenPages(result.current.data)[0].title).toBe("Newest");
    expect(result.current.hasPreviousPage).toBe(false);
  });

  it("gives each kind of card its own recycled cells", () => {
    expect(itemType(makePost())).toBe("text");
    expect(itemType(makePost({ media: { kind: "photos", photos: [] } }))).toBe("photos");
    expect(itemType(makePost({ media: { kind: "link", url: "https://x.y", preview: null } }))).toBe("link");
  });

  it("reloads from the top on refresh", async () => {
    feed.mockResolvedValue(page1);
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    feed.mockResolvedValue({ items: [makePost({ id: "n", title: "Newest" }), ...page1.items], nextCursor: "c1" });

    await act(async () => void (await result.current.refetch()));
    expect(feed).toHaveBeenLastCalledWith("new", undefined);
    await waitFor(() => expect(flattenPages(result.current.data)[0].title).toBe("Newest"));
  });

  it("shows posts, then the end of the feed", async () => {
    feed.mockResolvedValue({ items: page1.items, nextCursor: null });
    await render(<Feed />, { wrapper });
    expect(await screen.findByText("First")).toBeOnTheScreen();
    expect(screen.getByText("You're all caught up.")).toBeOnTheScreen();
  });

  it("shows the empty state", async () => {
    feed.mockResolvedValue({ items: [], nextCursor: null });
    await render(<Feed />, { wrapper });
    expect(await screen.findByText("It's quiet in here")).toBeOnTheScreen();
  });

  it("shows an error with retry when the first page fails", async () => {
    feed.mockRejectedValueOnce(new ApiRequestError("NETWORK", "offline", 0)).mockResolvedValue(page1);
    await render(<Feed />, { wrapper });
    expect(await screen.findByText("Couldn't load posts")).toBeOnTheScreen();
    expect(screen.getByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("First")).toBeOnTheScreen();
  });
});
