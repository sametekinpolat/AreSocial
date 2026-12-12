import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Sparkles } from "lucide-react-native";
import { ApiRequestError } from "@aresocial/shared/client";
import { PostList } from "@/components/post/post-list";
import { flattenPages, useFeed } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { ThemeProvider } from "@/theme/theme-provider";
import { makePost } from "./fixtures";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { feed: jest.fn() } }));
const feed = jest.mocked(api.feed);

const page1 = { items: [makePost({ id: "a", title: "First" }), makePost({ id: "b", title: "Second" })], nextCursor: "c1" };
/**
 * Like a screen, read `data` while rendering: TanStack Query re-renders only
 * for the result fields a component has read.
 */
const useFeedForTest = () => {
  const query = useFeed();
  void query.data;
  return query;
};

const page2 = { items: [makePost({ id: "b", title: "Second" }), makePost({ id: "c", title: "Third" })], nextCursor: null };

// One query cache per test, shared by every render in it.
let client: QueryClient;
function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider scheme="light">{children}</ThemeProvider>
    </QueryClientProvider>
  );
}

function Feed() {
  return <PostList query={useFeed()} context="feed" empty={{ icon: Sparkles, title: "It's quiet in here", description: "Nothing yet." }} />;
}

describe("feed paging", () => {
  beforeEach(() => {
    feed.mockReset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  });

  it("follows the cursor to the next page, without repeating posts", async () => {
    feed.mockImplementation(async (cursor) => (cursor === "c1" ? page2 : page1));
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => void (await result.current.fetchNextPage()));
    expect(feed).toHaveBeenLastCalledWith("c1");
    await waitFor(() => expect(flattenPages(result.current.data).map((p) => p.title)).toEqual(["First", "Second", "Third"]));
    expect(result.current.hasNextPage).toBe(false);
  });

  it("reloads from the top on refresh", async () => {
    feed.mockResolvedValue(page1);
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    feed.mockResolvedValue({ items: [makePost({ id: "n", title: "Newest" }), ...page1.items], nextCursor: "c1" });

    await act(async () => void (await result.current.refetch()));
    expect(feed).toHaveBeenLastCalledWith(undefined);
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
