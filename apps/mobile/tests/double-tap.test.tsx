import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { skipToken, useQuery, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import type { CommentData, CommentList } from "@aresocial/shared/comments";
import type { FeedPostData } from "@aresocial/shared/posts";
import PostScreen from "@/app/(app)/posts/[id]";
import { DOUBLE_TAP_MS } from "@/components/post/double-tap-upvote";
import { PostCard } from "@/components/post/post-card";
import { commentKeys } from "@/hooks/use-comments";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: "p1" }),
  Stack: { Screen: () => null },
  useIsFocused: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    posts: { get: jest.fn(), comments: jest.fn(), vote: jest.fn() },
    comments: { vote: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const signedIn = (yes = true) =>
  jest.mocked(useSession).mockReturnValue({ status: yes ? "signed-in" : "signed-out", user: { id: "u-me" } } as unknown as ReturnType<typeof useSession>);

/** A double-tap gesture recognised. */
const tap = (id: string) =>
  act(() => fireGestureHandler(getByGestureTestId(id), [{ state: State.BEGAN }, { state: State.ACTIVE, x: 40, y: 30 }, { state: State.END }]));

let client: QueryClient;

/** A card that watches its post in the cache, like the screens do. */
function CachedCard({ id, context }: { id: string; context: "feed" | "detail" }) {
  const { data } = useQuery<FeedPostData>({ queryKey: postKeys.post(id), queryFn: skipToken });
  return data ? <PostCard post={data} context={context} /> : null;
}

const renderCard = (post: FeedPostData, context: "feed" | "detail" = "feed") => {
  client.setQueryData(postKeys.post(post.id), post);
  return render(
    <TestProviders client={client}>
      <CachedCard id={post.id} context={context} />
    </TestProviders>
  );
};

const cachedPost = (id = "p1") => client.getQueryData<FeedPostData>(postKeys.post(id))!;

beforeEach(() => {
  client = testQueryClient();
  signedIn();
  jest.mocked(router.push).mockClear();
  jest.mocked(api.posts.vote).mockReset();
  jest.mocked(api.comments.vote).mockReset();
  jest.mocked(Haptics.impactAsync).mockClear();
});

/** Taps on a card or a photo: press in and release, `times` times in a row, with the finger moving `moved` points each time. */
const cardTap = async (target: ReturnType<typeof screen.getByText>, times = 2, moved = 0) => {
  for (let i = 0; i < times; i++) {
    await fireEvent(target, "pressIn", { nativeEvent: { pageX: 40, pageY: 30 } });
    await fireEvent.press(target, { nativeEvent: { pageX: 40, pageY: 30 + moved } });
  }
};

describe("double-tap to upvote a post (#109)", () => {
  it("upvotes once from anywhere on the card; a second double-tap changes nothing", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    await renderCard(makePost({ id: "p1", upvotes: 5, downvotes: 2, myVote: null }));

    await cardTap(screen.getByText("Bring your notes."));
    expect(api.posts.vote).toHaveBeenCalledWith("p1", 1);
    expect(Haptics.impactAsync).toHaveBeenCalled();
    expect(await screen.findByLabelText("Score 4")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole("button", { name: "Upvote" })).toBeEnabled());

    await cardTap(screen.getByText("Study group tonight"));
    expect(api.posts.vote).toHaveBeenCalledTimes(1);
    expect(cachedPost()).toMatchObject({ upvotes: 6, myVote: 1 });
    // A double-tap never opens the post, even after the wait.
    await new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50));
    expect(router.push).not.toHaveBeenCalled();
  });

  it("switches a downvote to an upvote", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    await renderCard(makePost({ id: "p1", upvotes: 5, downvotes: 3, myVote: -1 }));
    await cardTap(screen.getByText("Study group tonight"));
    expect(api.posts.vote).toHaveBeenCalledWith("p1", 1);
    expect(cachedPost()).toMatchObject({ upvotes: 6, downvotes: 2, myVote: 1 });
  });

  it("opens the post after a single tap, once the double-tap wait is over", async () => {
    await renderCard(makePost({ id: "p1" }));
    await cardTap(screen.getByText("Study group tonight"), 1);
    expect(router.push).not.toHaveBeenCalled();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p1" } }));
    expect(api.posts.vote).not.toHaveBeenCalled();
  });

  it("leaves the card's buttons alone", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 5, downvotes: 3, myVote: -1 });
    await renderCard(makePost({ id: "p1", upvotes: 5, downvotes: 2, myVote: null }));
    await fireEvent.press(screen.getByRole("button", { name: "Downvote" }));
    await fireEvent.press(screen.getByRole("button", { name: "Downvote" }));
    // Only the button's own votes: down, then back to none.
    expect(jest.mocked(api.posts.vote).mock.calls.map(([, v]) => v)).not.toContain(1);
  });

  it("upvotes from a photo, and a single tap still opens the viewer", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    const photo = { id: "ph1", url: "https://cdn.example.com/1.jpg", alt: "A whiteboard", width: 800, height: 600 };
    await renderCard(makePost({ id: "p1", upvotes: 5, downvotes: 2, myVote: null, media: { kind: "photos", photos: [photo] } }));
    await fireEvent(screen.getByLabelText("Photo"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });

    const thumbnail = screen.getByLabelText("A whiteboard. Opens full screen");
    // A finger that moved was scrolling (#668).
    await cardTap(thumbnail, 2, 30);
    await new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50));
    expect(api.posts.vote).not.toHaveBeenCalled();
    expect(screen.queryByHintText("Pinch or double tap to zoom")).toBeNull();

    await cardTap(thumbnail);
    expect(api.posts.vote).toHaveBeenCalledWith("p1", 1);
    await new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50));
    expect(screen.queryByHintText("Pinch or double tap to zoom")).toBeNull();

    await cardTap(thumbnail, 1);
    expect(await screen.findAllByHintText("Pinch or double tap to zoom")).toHaveLength(1);
  });

  it("upvotes from the rest of a photo card", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    const photo = { id: "ph1", url: "https://cdn.example.com/1.jpg", alt: "A whiteboard", width: 800, height: 600 };
    await renderCard(makePost({ id: "p1", myVote: null, media: { kind: "photos", photos: [photo] } }));
    await cardTap(screen.getByText("Study group tonight"));
    expect(api.posts.vote).toHaveBeenCalledWith("p1", 1);
  });

  it("upvotes on the post page too, where a single tap does nothing", async () => {
    jest.mocked(api.posts.vote).mockResolvedValue({ upvotes: 6, downvotes: 2, myVote: 1 });
    await renderCard(makePost({ id: "p1", upvotes: 5, downvotes: 2, myVote: null }), "detail");
    await cardTap(screen.getByText("Bring your notes."));
    expect(api.posts.vote).toHaveBeenCalledWith("p1", 1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("asks guests to log in instead of voting", async () => {
    signedIn(false);
    await renderCard(makePost({ id: "p1", myVote: null }));
    await cardTap(screen.getByText("Study group tonight"));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(api.posts.vote).not.toHaveBeenCalled();
  });
});

describe("double-tap to upvote a comment (#109)", () => {
  const comment = makeComment({ id: "c1", authorId: "u-op", authorHandle: "host", body: "Nice one", upvotes: 1, downvotes: 0, myVote: null });

  const renderThread = async (comments = [comment]) => {
    jest.mocked(api.posts.get).mockResolvedValue(makePost({ id: "p1", authorId: "u-op" }));
    jest.mocked(api.posts.comments).mockResolvedValue({ items: comments, nextCursor: null });
    await render(
      <TestProviders client={client}>
        <CommentDraftsProvider>
          <PostScreen />
        </CommentDraftsProvider>
      </TestProviders>
    );
    await screen.findByText("Nice one");
  };

  const cachedComment = (id: string) => client.getQueryData<CommentList>(commentKeys.list("p1"))!.items.find((c) => c.id === id)!;

  it("upvotes once; a second double-tap changes nothing", async () => {
    jest.mocked(api.comments.vote).mockResolvedValue({ upvotes: 2, downvotes: 0, myVote: 1 });
    await renderThread();

    await tap("comment-c1");
    expect(api.comments.vote).toHaveBeenCalledWith("c1", 1);
    await waitFor(() => expect(cachedComment("c1")).toMatchObject({ upvotes: 2, myVote: 1 }));

    await tap("comment-c1");
    expect(api.comments.vote).toHaveBeenCalledTimes(1);
  });

  it("isn't offered on deleted comments", async () => {
    await renderThread([comment, makeComment({ id: "gone", isDeleted: true, body: null, authorId: "", authorHandle: "deleted" })]);
    expect(() => getByGestureTestId("comment-gone")).toThrow();
  });
});
