import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { skipToken, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import type { Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { PostCard } from "@/components/post/post-card";
import { postKeys } from "@/hooks/use-posts";
import { savedKeys } from "@/hooks/use-saved";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { posts: { vote: jest.fn(), save: jest.fn() } } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn(() => ({ status: "signed-in" })) }));
const save = jest.mocked(api.posts.save);

const page = (items: FeedPostData[]): InfiniteData<Page<FeedPostData>> => ({
  pages: [{ items, nextCursor: null }],
  pageParams: [undefined],
});

/** A card that watches its post in the cache, like the post screen does. */
function CachedCard({ id }: { id: string }) {
  const { data } = useQuery<FeedPostData>({ queryKey: postKeys.post(id), queryFn: skipToken });
  return data ? <PostCard post={data} context="detail" /> : null;
}

describe("saving a post (#108)", () => {
  let client: QueryClient;
  const post = makePost({ id: "p1", isSaved: false });

  beforeEach(() => {
    client = testQueryClient();
    client.setQueryData(postKeys.feed, page([post]));
    client.setQueryData(postKeys.post("p1"), post);
    save.mockReset();
    jest.mocked(router.push).mockClear();
    jest.mocked(useSession).mockReturnValue({ status: "signed-in" } as ReturnType<typeof useSession>);
  });

  const renderCard = () =>
    render(
      <TestProviders client={client}>
        <CachedCard id="p1" />
      </TestProviders>
    );
  const feedCopy = () => client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed)!.pages[0].items[0];

  it("shows Saved at once, everywhere the post is cached, and sets rather than toggles", async () => {
    let finish!: (value: { saved: boolean }) => void;
    save.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderCard();

    await fireEvent.press(screen.getByRole("button", { name: "Save post" }));
    expect(save).toHaveBeenCalledWith("p1", true);
    expect(feedCopy()).toMatchObject({ isSaved: true });
    expect(await screen.findByRole("button", { name: "Unsave post" })).toBeSelected();
    expect(screen.getByText("Saved")).toBeOnTheScreen();

    finish({ saved: true });
    expect(await screen.findByText("Post saved")).toBeOnTheScreen();
  });

  it("unsaves a saved post", async () => {
    client.setQueryData(postKeys.post("p1"), { ...post, isSaved: true });
    save.mockResolvedValue({ saved: false });
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Unsave post" }));
    expect(save).toHaveBeenCalledWith("p1", false);
    expect(await screen.findByText("Removed from saved")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save post" })).not.toBeSelected();
  });

  it("puts it back and shows why when saving fails", async () => {
    save.mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Save post" }));
    expect(await screen.findByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    await waitFor(() => expect(feedCopy()).toMatchObject({ isSaved: false }));
    expect(screen.getByRole("button", { name: "Save post" })).toBeOnTheScreen();
  });

  it("refreshes the Saved list after a new save", async () => {
    client.setQueryData(savedKeys.posts, page([]));
    save.mockResolvedValue({ saved: true });
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Save post" }));
    await waitFor(() => expect(client.getQueryState(savedKeys.posts)?.isInvalidated).toBe(true));
  });

  it("asks guests to log in instead of saving", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Save post" }));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(save).not.toHaveBeenCalled();
  });
});
