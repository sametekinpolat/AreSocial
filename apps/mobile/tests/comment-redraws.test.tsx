import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { ApiRequestError } from "@aresocial/shared/client";
import { commentList, patchComment, type CommentData, type CommentList } from "@aresocial/shared/comments";
import PostScreen from "@/app/(app)/posts/[id]";
import { commentKeys } from "@/hooks/use-comments";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { useSession } from "@/providers/session";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/**
 * Which comments a tap redraws (#492): every comment shows one time, and every
 * open one has one double-tap area. A first draw doesn't count: the list also
 * takes rows at its end away and puts them back.
 */
const mockRedrawn: { times: string[]; bodies: string[] } = { times: [], bodies: [] };
jest.mock("@/components/ui/relative-time", () => {
  const { useRef } = jest.requireActual("react");
  const { RelativeTime } = jest.requireActual("@/components/ui/relative-time");
  return {
    RelativeTime: (props: { date: string }) => {
      const draws = useRef(0);
      if (draws.current++) mockRedrawn.times.push(props.date);
      return <RelativeTime {...props} />;
    },
  };
});
jest.mock("@/components/post/double-tap-upvote", () => {
  const { useRef } = jest.requireActual("react");
  const actual = jest.requireActual("@/components/post/double-tap-upvote");
  return {
    ...actual,
    DoubleTapUpvote: (props: { testID?: string }) => {
      const draws = useRef(0);
      if (draws.current++) mockRedrawn.bodies.push(props.testID ?? "");
      return <actual.DoubleTapUpvote {...props} />;
    },
  };
});

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: "p1" }),
  Stack: { Screen: () => null },
  useIsFocused: jest.fn(() => true),
  usePreventRemove: jest.fn(),
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    posts: {},
    comments: { vote: jest.fn(), save: jest.fn(), replies: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const START = Date.parse("2026-12-01T10:00:00.000Z");
/** Each comment has its own time, which tells them apart. */
const ids = new Map<string, string>();
const at = (id: string, parentCommentId: string | null, over: Partial<CommentData> = {}) => {
  const createdAt = new Date(START + ids.size * 60_000).toISOString();
  ids.set(createdAt, id);
  return makeComment({ id, parentCommentId, createdAt, authorId: `u-${id}`, authorHandle: id, body: `Text of ${id}`, ...over });
};

/** Conversations of four: t0, its replies t0a and t0b, and t0b's reply t0c. The first has three more replies to load. */
const conversations = (n: number) => {
  ids.clear();
  return Array.from({ length: n }, (_, i) => {
    const t = `t${i}`;
    return [
      at(t, null, { replyCount: i === 0 ? 5 : 2 }),
      at(`${t}a`, t),
      at(`${t}b`, t, { replyCount: 1 }),
      at(`${t}c`, `${t}b`),
    ];
  }).flat();
};

let client: QueryClient;
const signedInAs = (id: string | null) =>
  jest.mocked(useSession).mockReturnValue({ status: id ? "signed-in" : "signed-out", user: id ? { id } : null } as ReturnType<typeof useSession>);

const App = ({ scheme }: { scheme?: "light" | "dark" }) => (
  <TestProviders client={client} scheme={scheme}>
    <CommentDraftsProvider>
      <PostScreen />
    </CommentDraftsProvider>
  </TestProviders>
);

/** Opens the post with every comment drawn, like after scrolling through it. */
async function open(count: number) {
  const items = conversations(count);
  client.setQueryData(commentKeys.list("p1"), commentList({ items, nextCursor: null }));
  const view = await render(<App />);
  const list = screen.getByTestId("comments");
  await fireEvent(list, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 100_000 } } });
  // Ten more rows are drawn each time the content grows.
  for (let height = 1; !screen.queryByText(`Text of t${count - 1}c`) && height <= count; height++) {
    await fireEvent(list, "contentSizeChange", 390, height);
    await act(() => new Promise((done) => setTimeout(done, 60)));
  }
  expect(screen.getByText(`Text of t${count - 1}c`)).toBeOnTheScreen();
  forget();
  return view;
}
const forget = () => {
  mockRedrawn.times = [];
  mockRedrawn.bodies = [];
};
/** The comments redrawn since the last look, in the order of the thread. */
const redrawn = () => {
  const found = new Set([
    ...mockRedrawn.times.flatMap((date) => ids.get(date) ?? []),
    ...mockRedrawn.bodies.flatMap((id) => (id.startsWith("comment-") ? id.slice("comment-".length) : [])),
  ]);
  forget();
  return [...ids.values()].filter((id) => found.has(id));
};
const comment = (id: string) => client.getQueryData<CommentList>(commentKeys.list("p1"))!.items.find((c) => c.id === id)!;
/** The server's or the app's own change to one comment. */
const patch = (id: string, change: Partial<CommentData>) =>
  client.setQueryData<CommentList>(commentKeys.list("p1"), (list) => list && patchComment(list, id, (c) => ({ ...c, ...change })));
const press = (name: string, index = 0) => fireEvent.press(screen.getAllByRole("button", { name })[index]);

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity } });
  client.setQueryData(postKeys.post("p1"), makePost({ id: "p1", authorId: "u-op" }));
  signedInAs("u-me");
});

afterEach(() => jest.restoreAllMocks());

// Before #492 each of these redrew every comment, so the numbers grew with the thread.
describe.each([10, 25])("in a thread of %i conversations", (count) => {
  it("Reply redraws no comment", async () => {
    await open(count);
    await press("Reply to u/t3");
    expect(screen.getByText("Replying to u/t3")).toBeOnTheScreen();
    expect(redrawn()).toEqual([]);
  });

  it("a vote redraws its comment, also when it fails and goes back", async () => {
    jest.mocked(api.comments.vote).mockRejectedValue(new ApiRequestError("FORBIDDEN", "You can't vote here.", 403));
    await open(count);
    await press("Upvote", 6);
    await waitFor(() => expect(api.comments.vote).toHaveBeenCalledWith("t1a", 1));
    expect(redrawn()).toEqual(["t1a"]);
    expect(comment("t1a")).toMatchObject({ upvotes: 1, myVote: null });
    expect(await screen.findByText("You can't vote here.")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Upvote" })[6]).not.toBeSelected();
  });

  it("a save redraws its comment", async () => {
    jest.mocked(api.comments.save).mockResolvedValue({ saved: true });
    await open(count);
    await press("Save comment", 5);
    expect(await screen.findByRole("button", { name: "Unsave comment" })).toBeOnTheScreen();
    expect(redrawn()).toEqual(["t1a"]);
  });

  it("collapsing and opening a thread redraws its comment", async () => {
    await open(count);
    await press("Collapse thread");
    expect(screen.queryByText("Text of t0a")).toBeNull();
    expect(redrawn()).toEqual(["t0"]);
    await press("5 replies");
    expect(screen.getByText("Text of t0a")).toBeOnTheScreen();
    expect(redrawn()).toEqual(["t0"]);
  });

  it("more replies redraw only the comment they belong to", async () => {
    await open(count);
    const items = ["n1", "n2", "n3"].map((id) => at(id, "t0"));
    jest.mocked(api.comments.replies).mockResolvedValue({ items });
    await press("Show 3 more replies");
    expect(await screen.findByText("Text of n3")).toBeOnTheScreen();
    expect(screen.queryByText(/^Show \d+ more/)).toBeNull();
    expect(redrawn()).toEqual(["t0"]);
  });
});

describe("what still shows at once", () => {
  it.each<[string, Partial<CommentData>, string]>([
    ["new text", { body: "Better text" }, "Better text"],
    ["a pin", { isPinned: true }, "Pinned"],
    ["a moderator's removal", { isDeleted: true, removedByMod: true, body: null }, "Removed by moderators"],
    ["a deletion", { isDeleted: true, body: null }, "Deleted comment"],
    ["a blocked author", { isHidden: true }, "Comment from someone you blocked"],
    ["an author who blocked you", { isUnavailable: true, body: null }, "Comment unavailable"],
    ["a new reply count", { replyCount: 4 }, "Show 4 more replies"],
  ])("%s, on that comment only", async (_, change, shown) => {
    await open(10);
    await act(async () => patch("t1a", change));
    expect(await screen.findByText(shown)).toBeOnTheScreen();
    expect(redrawn()).toEqual(["t1a"]);
  });

  it("signing out and another theme, on every comment", async () => {
    const view = await open(10);
    const all = [...ids.values()];
    signedInAs(null);
    await view.rerender(<App />);
    expect(redrawn()).toEqual(all);
    await view.rerender(<App scheme="dark" />);
    expect(redrawn()).toEqual(all);
  });

  it("a time label that changed, on any tap", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(START + 50 * 60_000);
    await open(10);
    expect(screen.getByText("50m")).toBeOnTheScreen();
    now.mockReturnValue(START + 61 * 60_000);
    await press("Reply to u/t3");
    expect(screen.getByText("50m")).toBeOnTheScreen(); // written 11 minutes after the first one
    expect(screen.getAllByText("1h")).toHaveLength(2);
  });
});
