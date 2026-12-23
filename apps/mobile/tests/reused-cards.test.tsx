import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { skipToken, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import type { Page } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import SavedScreen from "@/app/(app)/saved";
import { PostCard } from "@/components/post/post-card";
import { postKeys } from "@/hooks/use-posts";
import { savedKeys } from "@/hooks/use-saved";
import { api } from "@/lib/api";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** Lists hand a card to another post while scrolling (#361): nothing of the first post may stay behind. */

jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: { posts: { vote: jest.fn(), save: jest.fn() }, events: { rsvp: jest.fn() }, me: { saved: { posts: jest.fn(), comments: jest.fn() } } },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "u-me" } }) }));

const OFFLINE = "Can't reach AreSocial. Check your connection and try again.";
const button = (name: string) => screen.getByRole("button", { name });

let client: QueryClient;
beforeEach(() => {
  client = testQueryClient();
  jest.clearAllMocks();
});

/** The card for the post it's given, kept up to date from the cache. Changing `id` reuses it, like FlashList does. */
function Card({ id }: { id: string }) {
  const { data } = useQuery<FeedPostData>({ queryKey: postKeys.post(id), queryFn: skipToken });
  return data ? <PostCard post={data} /> : null;
}
const cardFor = (...ids: string[]) => (
  <TestProviders client={client}>
    {ids.map((id, slot) => (
      <Card key={slot} id={id} />
    ))}
  </TestProviders>
);

const event = (id: string, participantCount: number) => ({
  id,
  startTime: new Date(Date.now() + 86_400_000).toISOString(),
  endTime: new Date(Date.now() + 90_000_000).toISOString(),
  participantCount,
  isParticipating: false,
});

describe.each([
  {
    what: "vote",
    call: api.posts.vote as jest.Mock,
    press: "Upvote",
    answer: { upvotes: 9, downvotes: 0, myVote: 1 },
    stored: { upvotes: 9, myVote: 1 },
    toast: null,
    sentFor: ["a", 1],
    sentForNext: ["b", 1],
  },
  {
    what: "save",
    call: api.posts.save as jest.Mock,
    press: "Save post",
    answer: { saved: true },
    stored: { isSaved: true },
    toast: "Post saved",
    sentFor: ["a", true],
    sentForNext: ["b", true],
  },
  {
    what: "RSVP",
    call: api.events.rsvp as jest.Mock,
    press: "RSVP",
    answer: { going: true, participantCount: 7 },
    stored: { event: expect.objectContaining({ isParticipating: true, participantCount: 7 }) },
    toast: "You're going! 🎉",
    sentFor: ["event-a", true],
    sentForNext: ["event-b", true],
  },
])("a $what still being sent when the card changes post", ({ call, press, answer, stored, toast, sentFor, sentForNext }) => {
  const a = makePost({ id: "a", title: "First", upvotes: 5, downvotes: 0, event: event("event-a", 4) });
  const b = makePost({ id: "b", title: "Second", upvotes: 50, downvotes: 0, event: event("event-b", 40) });
  const cached = (id: string) => client.getQueryData<FeedPostData>(postKeys.post(id));
  let finish!: (value: unknown) => void;
  let fail!: (error: Error) => void;

  beforeEach(() => {
    client.setQueryData(postKeys.post("a"), a);
    client.setQueryData(postKeys.post("b"), b);
    call.mockReset();
    call.mockReturnValueOnce(
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      })
    );
  });

  async function actThenReuse() {
    const view = await render(cardFor("a"));
    await fireEvent.press(button(press));
    expect(call).toHaveBeenCalledWith(...sentFor);
    await view.rerender(cardFor("b"));
    expect(screen.getByText("Second")).toBeOnTheScreen();
    return view;
  }

  it("stores the answer on its own post", async () => {
    await actThenReuse();
    await act(async () => finish(answer));
    await waitFor(() => expect(cached("a")).toMatchObject(stored));
    if (toast) expect(await screen.findByText(toast)).toBeOnTheScreen();
    expect(cached("b")).toEqual(b);
  });

  it("puts only its own post back when it fails, and says why", async () => {
    await actThenReuse();
    await act(async () => fail(new ApiRequestError("NETWORK", "offline", 0)));
    expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
    expect(cached("a")).toEqual(a);
    expect(cached("b")).toEqual(b);
  });

  it("leaves the next post's button working", async () => {
    await actThenReuse();
    await waitFor(() => expect(button(press)).toBeEnabled());
    call.mockReturnValueOnce(new Promise(() => undefined));
    await fireEvent.press(button(press));
    expect(call).toHaveBeenLastCalledWith(...sentForNext);
  });

  it("keeps the button disabled wherever that post shows, until the answer", async () => {
    const view = await actThenReuse();
    await view.rerender(cardFor("a", "a"));
    const label = { Upvote: "Upvote", "Save post": "Unsave post", RSVP: "Going. Tap to cancel your RSVP" }[press]!;
    await waitFor(() => screen.getAllByRole("button", { name: label }).forEach((b) => expect(b).toBeDisabled()));
    expect(screen.getAllByRole("button", { name: label })).toHaveLength(2);
    await act(async () => finish(answer));
    await waitFor(() => screen.getAllByRole("button", { name: label }).forEach((b) => expect(b).toBeEnabled()));
    expect(call).toHaveBeenCalledTimes(1);
  });
});

describe("unsaving from a long Saved list", () => {
  const posts = Array.from({ length: 40 }, (_, i) => makePost({ id: `p${i}`, title: `Post ${i}`, isSaved: true }));
  const unsaved = () =>
    client
      .getQueryData<InfiniteData<Page<FeedPostData>>>(savedKeys.posts)!
      .pages[0].items.filter((p) => !p.isSaved)
      .map((p) => p.id);
  let finish!: (value: { saved: boolean }) => void;
  let fail!: (error: Error) => void;

  beforeEach(async () => {
    jest.mocked(api.me.saved.posts).mockResolvedValue({ items: posts, nextCursor: null });
    jest.mocked(api.posts.save).mockReturnValue(
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      })
    );
    await render(
      <TestProviders client={client}>
        <SavedScreen />
      </TestProviders>
    );
    await screen.findByText("Post 0");
    // Only part of the list is drawn, so the card has a next post to go to.
    expect(screen.queryByText("Post 39")).toBeNull();
    await fireEvent.press(screen.getAllByRole("button", { name: "Unsave post" })[0]);
    await waitFor(() => expect(screen.queryByText("Post 0")).toBeNull());
  });

  it("removes only that post", async () => {
    await act(async () => finish({ saved: false }));
    expect(await screen.findByText("Removed from saved")).toBeOnTheScreen();
    expect(unsaved()).toEqual(["p0"]);
  });

  it("brings it back when it fails", async () => {
    await act(async () => fail(new ApiRequestError("NETWORK", "offline", 0)));
    expect(await screen.findByText("Post 0")).toBeOnTheScreen();
    expect(unsaved()).toEqual([]);
  });
});

describe("what a reused card shows", () => {
  const show = (post: FeedPostData) => (
    <TestProviders client={client}>
      <PostCard post={post} />
    </TestProviders>
  );

  it("starts at the first photo", async () => {
    const photos = (id: string, count: number) =>
      Array.from({ length: count }, (_, i) => ({ id: `${id}${i}`, url: `https://cdn.example.com/${id}${i}.jpg`, alt: `${id} ${i}`, caption: `Caption ${id}${i}`, width: 800, height: 600 }));
    const view = await render(show(makePost({ id: "a", media: { kind: "photos", photos: photos("a", 4) } })));
    await fireEvent(screen.getByLabelText("4 photos"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
    // The strip itself has no label, and `fireEvent` skips scroll views that don't claim the touch.
    let strip = screen.getByLabelText("a 0. Opens full screen");
    while (!strip.props.onMomentumScrollEnd) strip = strip.parent!;
    await act(async () => strip.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 640 } } }));
    expect(screen.getByText("3/4")).toBeOnTheScreen();
    expect(screen.getByText("Caption a2")).toBeOnTheScreen();

    await view.rerender(show(makePost({ id: "b", media: { kind: "photos", photos: photos("b", 2) } })));
    expect(screen.getByText("1/2")).toBeOnTheScreen();
    expect(screen.getByText("Caption b0")).toBeOnTheScreen();
  });

  it("doesn't play the next video", async () => {
    const video = (id: string) => makePost({ id, media: { kind: "video", video: { url: `https://cdn.example.com/${id}.mp4`, posterUrl: null } } as FeedPostData["media"] });
    const view = await render(show(video("a")));
    await fireEvent.press(button("Play video"));
    expect(screen.queryByRole("button", { name: "Play video" })).toBeNull();
    await view.rerender(show(video("b")));
    expect(button("Play video")).toBeOnTheScreen();
  });

  it("hides the next post's spoiler", async () => {
    const spoiler = (id: string, text: string) => {
      const content: RichTextDoc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, marks: [{ type: "spoiler" }] }] }] };
      return makePost({ id, content });
    };
    const view = await render(show(spoiler("a", "Ada wins")));
    await fireEvent.press(button("Spoiler, double tap to reveal"));
    expect(screen.getByText(/Ada wins/)).toBeOnTheScreen();
    await view.rerender(show(spoiler("b", "Bo loses")));
    expect(screen.queryByText(/Bo loses/)).toBeNull();
    expect(button("Spoiler, double tap to reveal")).toBeOnTheScreen();
  });
});
