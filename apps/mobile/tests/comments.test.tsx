import { AccessibilityInfo, Alert, FlatList, Share } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router, useIsFocused, usePreventRemove } from "expo-router";
import { KeyboardController } from "react-native-keyboard-controller";
import { ApiRequestError } from "@aresocial/shared/client";
import type { CommentData, CommentList } from "@aresocial/shared/comments";
import { SIMPLIFIED_NOTICE } from "@aresocial/shared/rich-text/editor";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import PostScreen from "@/app/(app)/posts/[id]";
import { commentKeys } from "@/hooks/use-comments";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { useSession } from "@/providers/session";
import { makeComment, makePost } from "./fixtures";
import { closing } from "./mocks/modal";
import { TestProviders, testQueryClient } from "./providers";

const mockParams: { id: string; comment?: string } = { id: "p1" };
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
  useIsFocused: jest.fn(() => true),
  usePreventRemove: jest.fn(),
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    posts: { get: jest.fn(), comments: jest.fn(), comment: jest.fn(), vote: jest.fn() },
    comments: { edit: jest.fn(), delete: jest.fn(), vote: jest.fn(), save: jest.fn(), replies: jest.fn(), thread: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const ME = "u-me";
const post = makePost({ id: "p1", authorId: "u-op", commentCount: 3 });
const text = (t: string, marks?: { type: string }[]) => (marks ? { type: "text", text: t, marks } : { type: "text", text: t });
const p = (...content: object[]) => ({ type: "paragraph", content });
const doc = (...content: object[]) => ({ type: "doc", content }) as RichTextDoc;

/** The comment field (a native rich-text input): the user types, then the bar reads it on Send. */
async function typeInto(label: string, html: string) {
  const field = screen.getByLabelText(label);
  (field.props.editorApi as { html?: string }).html = html;
  await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
}

const thread: CommentData[] = [
  makeComment({ id: "a", authorId: "u-op", authorHandle: "host", body: "**Welcome** everyone" }),
  makeComment({ id: "b", parentCommentId: "a", authorId: ME, authorHandle: "me", body: "Thanks!" }),
  makeComment({ id: "gone", isDeleted: true, body: null, authorId: "", authorHandle: "deleted", createdAt: "2026-12-01T11:00:00.000Z" }),
  makeComment({ id: "hid", isHidden: true, authorHandle: "troll", body: "Hidden words", createdAt: "2026-12-01T11:30:00.000Z" }),
];

let client: QueryClient;
const renderPost = () =>
  render(
    <TestProviders client={client}>
      <CommentDraftsProvider>
        <PostScreen />
      </CommentDraftsProvider>
    </TestProviders>
  );
const signedIn = (yes: boolean) =>
  jest.mocked(useSession).mockReturnValue({ status: yes ? "signed-in" : "signed-out", user: yes ? { id: ME } : null } as ReturnType<typeof useSession>);
const reachEnd = () => act(async () => void fireEvent(screen.getByTestId("comments"), "endReached"));
const cachedComment = (id: string) => client.getQueryData<CommentList>(commentKeys.list("p1"))!.items.find((c) => c.id === id)!;
const commentCount = () => client.getQueryData<typeof post>(postKeys.post("p1"))!.commentCount;

beforeEach(() => {
  jest.clearAllMocks();
  delete mockParams.comment;
  client = testQueryClient();
  client.setQueryData(postKeys.post("p1"), post);
  jest.mocked(api.posts.get).mockResolvedValue(post);
  jest.mocked(api.posts.comments).mockResolvedValue({ items: thread, nextCursor: null });
  signedIn(true);
});

describe("post comments", () => {
  it("shows the thread with Markdown, badges, and the web's wording", async () => {
    await renderPost();
    expect(await screen.findByText("Welcome")).toBeOnTheScreen();
    expect(screen.getByText("Thanks!")).toBeOnTheScreen();
    expect(screen.getByText("OP")).toBeOnTheScreen();
    expect(screen.getByText("You")).toBeOnTheScreen();
    expect(screen.getByText("Deleted comment")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("3 comments")).toHaveLength(2); // the post's button and the section count

    expect(screen.getByText("Comment from someone you blocked")).toBeOnTheScreen();
    expect(screen.queryByText("Hidden words")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByText("Hidden words")).toBeOnTheScreen();
  });

  it("collapses a thread from its line and opens it again", async () => {
    await renderPost();
    await screen.findByText("Thanks!");
    await fireEvent.press(screen.getAllByRole("button", { name: "Collapse thread" })[0]);
    expect(screen.queryByText("Thanks!")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "1 reply" }));
    expect(screen.getByText("Thanks!")).toBeOnTheScreen();
  });

  it("replies from the bar, then shows the reply in place and counts it", async () => {
    jest.mocked(api.posts.comment).mockResolvedValue(
      makeComment({ id: "new", parentCommentId: "a", authorId: ME, authorHandle: "me", body: "Glad to be here", createdAt: "2026-12-01T12:00:00.000Z" })
    );
    await renderPost();
    await fireEvent.press(await screen.findByRole("button", { name: "Reply to u/host" }));
    expect(screen.getByText("Replying to u/host")).toBeOnTheScreen();
    await typeInto("Reply", "<html>\n<p>Glad to be <b>here</b></p>\n</html>");
    await fireEvent.press(screen.getByRole("button", { name: "Send comment" }));

    expect(api.posts.comment).toHaveBeenCalledWith("p1", {
      content: doc(p(text("Glad to be "), text("here", [{ type: "bold" }]))),
      parentCommentId: "a",
      clientKey: expect.any(String),
    });
    expect(await screen.findByText("Glad to be here")).toBeOnTheScreen();
    expect(screen.queryByText("Replying to u/host")).toBeNull();
    expect(commentCount()).toBe(4);
  });

  it("shows why a comment was refused, in the bar", async () => {
    jest.mocked(api.posts.comment).mockRejectedValue(new ApiRequestError("FORBIDDEN", "You are muted in this community and can't post or comment.", 403));
    await renderPost();
    await screen.findByLabelText("Comment");
    await typeInto("Comment", "<html>\n<p>Hello</p>\n</html>");
    await fireEvent.press(screen.getByRole("button", { name: "Send comment" }));
    expect(await screen.findByText("You are muted in this community and can't post or comment.")).toBeOnTheScreen();
    // What was written stays in the field.
    expect(screen.getByLabelText("Comment").props.editorApi.html).toContain("Hello");
  });

  it("edits your own comment from its menu", async () => {
    jest.mocked(api.comments.edit).mockResolvedValue({ ...thread[1], body: "Thanks a lot!", content: doc(p(text("Thanks a lot!"))) });
    await renderPost();
    await screen.findByText("Thanks!");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[1]);
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByText("Editing comment")).toBeOnTheScreen();
    // The older Markdown comment opens converted in the editor (#156).
    expect(screen.getByLabelText("Edit comment").props.defaultValue).toContain("Thanks!");
    await typeInto("Edit comment", "<html>\n<p>Thanks a lot!</p>\n</html>");
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));
    expect(api.comments.edit).toHaveBeenCalledWith("b", doc(p(text("Thanks a lot!"))));
    expect(await screen.findByText("Thanks a lot!")).toBeOnTheScreen();
  });

  it("saves a comment nobody changed as it was, and says when an edit simplifies it (#434)", async () => {
    const item = (...content: unknown[]) => ({ type: "listItem", content });
    const list = { type: "orderedList", attrs: { start: 3 }, content: [item(p(text("outer")), { type: "bulletList", content: [item(p(text("inner")))] })] };
    const comment = makeComment({ id: "b", authorId: ME, authorHandle: "me", content: doc(list as never) });
    jest.mocked(api.posts.comments).mockResolvedValue({ items: [comment], nextCursor: null });
    jest.mocked(api.comments.edit).mockResolvedValue(comment);
    await renderPost();
    const open = async () => {
      await fireEvent.press(await screen.findByRole("button", { name: "More actions" }));
      await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
      return screen.getByLabelText("Edit comment").props.defaultValue as string;
    };
    const html = await open();
    await typeInto("Edit comment", html);
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));
    expect(api.comments.edit).toHaveBeenCalledWith("b", doc(list as never));

    await open();
    await typeInto("Edit comment", html.replace("inner", "changed"));
    expect(await screen.findByText(SIMPLIFIED_NOTICE)).toBeOnTheScreen();
  });

  it("doesn't edit a comment with something newer than the app (#444)", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const content = { type: "doc", content: [{ type: "poll" }] } as never;
    jest.mocked(api.posts.comments).mockResolvedValue({ items: [makeComment({ id: "b", authorId: ME, authorHandle: "me", content })], nextCursor: null });
    await renderPost();
    await fireEvent.press(await screen.findByRole("button", { name: "More actions" }));
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByText(/Edit it on the website/)).toBeOnTheScreen();
    expect(screen.queryByText("Editing comment")).toBeNull();
  });

  it("offers Edit and Delete only on your own comments, and Report and Block on others'", async () => {
    await renderPost();
    await screen.findByText("Welcome");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[0]);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Report comment" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/report", params: { kind: "comment", id: "a", subject: "this comment" } });

    const alert = jest.spyOn(Alert, "alert");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[0]);
    await fireEvent.press(screen.getByRole("button", { name: "Block u/host" }));
    expect(alert.mock.lastCall![0]).toBe("Block u/host?");

    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[1]);
    expect(screen.queryByRole("button", { name: "Report comment" })).toBeNull();
  });

  it("deletes after the phone's confirmation", async () => {
    jest.mocked(api.comments.delete).mockResolvedValue(undefined);
    const alert = jest.spyOn(Alert, "alert");
    await renderPost();
    await screen.findByText("Thanks!");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[1]);
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));

    expect(alert).toHaveBeenCalledWith("Delete comment?", "This can't be undone.", expect.any(Array));
    expect(api.comments.delete).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2]!;
    buttons.find((b) => b.style === "destructive")!.onPress!();

    await waitFor(() => expect(screen.getAllByText("Deleted comment")).toHaveLength(2));
    expect(api.comments.delete).toHaveBeenCalledWith("b");
    expect(screen.queryByText("Thanks!")).toBeNull();
    expect(commentCount()).toBe(2);
  });

  it("votes and saves at once, and rolls back with a toast when that fails", async () => {
    jest.mocked(api.comments.vote).mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    jest.mocked(api.comments.save).mockResolvedValue({ saved: true });
    await renderPost();
    await screen.findByText("Welcome");

    const first = screen.getAllByRole("button", { name: "Upvote" })[1];
    await fireEvent.press(first);
    expect(api.comments.vote).toHaveBeenCalledWith("a", 1);
    expect(await screen.findByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    expect(cachedComment("a")).toMatchObject({ upvotes: 1, myVote: null });

    await fireEvent.press(screen.getAllByRole("button", { name: "Save comment" })[0]);
    expect(api.comments.save).toHaveBeenCalledWith("a", true);
    expect(await screen.findByText("Comment saved")).toBeOnTheScreen();
    expect(cachedComment("a").isSaved).toBe(true);
  });

  it("asks guests to log in from the bar and the actions", async () => {
    signedIn(false);
    await renderPost();
    await screen.findByText("Welcome");
    await fireEvent.press(screen.getByRole("button", { name: "Log in to comment" }));
    await fireEvent.press(screen.getByRole("button", { name: "Reply to u/host" }));
    await fireEvent.press(screen.getAllByRole("button", { name: "Save comment" })[0]);
    expect(router.push).toHaveBeenCalledTimes(3);
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(api.comments.save).not.toHaveBeenCalled();
  });

  it("shows the empty state and the error state with retry", async () => {
    jest.mocked(api.posts.comments).mockRejectedValueOnce(new ApiRequestError("NETWORK", "offline", 0)).mockResolvedValue({ items: [], nextCursor: null });
    await renderPost();
    expect(await screen.findByText("Couldn't load comments")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No comments yet")).toBeOnTheScreen();
  });
});


describe("comment pages (#205)", () => {
  it("loads more replies to a comment, after the last one it has", async () => {
    jest.mocked(api.posts.comments).mockResolvedValue({ items: [{ ...thread[0], replyCount: 3 }, thread[1]], nextCursor: null });
    jest
      .mocked(api.comments.replies)
      .mockResolvedValue({ items: [makeComment({ id: "c", parentCommentId: "a", body: "Late reply", createdAt: "2026-12-01T13:00:00.000Z" })] });
    await renderPost();
    await fireEvent.press(await screen.findByRole("button", { name: "Show 2 more replies" }));
    expect(api.comments.replies).toHaveBeenCalledWith("a", "b");
    expect(await screen.findByText("Late reply")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show 1 more reply" })).toBeOnTheScreen();
  });

  it("loads the next page of comments near the end, in the same sort", async () => {
    jest
      .mocked(api.posts.comments)
      .mockResolvedValueOnce({ items: [thread[0]], nextCursor: "next" })
      .mockResolvedValueOnce({ items: [makeComment({ id: "z", body: "Page two" })], nextCursor: null });
    await renderPost();
    await screen.findByText("Welcome");
    await reachEnd();
    expect(api.posts.comments).toHaveBeenLastCalledWith("p1", "best", "next");
    expect(await screen.findByText("Page two")).toBeOnTheScreen();
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
    await reachEnd();
    expect(api.posts.comments).toHaveBeenCalledTimes(2);
  });

  it("keeps the comments when the next page fails, and tries again only when asked", async () => {
    jest
      .mocked(api.posts.comments)
      .mockResolvedValueOnce({ items: [thread[0]], nextCursor: "next" })
      .mockRejectedValueOnce(new ApiRequestError("INTERNAL", "Server trouble", 500))
      .mockResolvedValueOnce({ items: [makeComment({ id: "z", body: "Page two" })], nextCursor: null });
    await renderPost();
    await screen.findByText("Welcome");
    await reachEnd();
    const again = await screen.findByRole("button", { name: "Try again" });
    await reachEnd();
    expect(api.posts.comments).toHaveBeenCalledTimes(2);
    await fireEvent.press(again);
    expect(await screen.findByText("Page two")).toBeOnTheScreen();
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
  });
});

describe("changing the sort (#483)", () => {
  const pageOf = (sort: string, nextCursor: string | null = `${sort}-2`) => ({
    items: [1, 2].map((n) => makeComment({ id: `${sort}${n}`, body: `${sort} ${n}`, createdAt: `2026-12-01T1${n}:00:00.000Z` })),
    nextCursor,
  });
  type Answer = { resolve: (page: ReturnType<typeof pageOf>) => void; reject: (error: Error) => void };
  /** Requests that wait to be answered, by "sort" or "sort cursor". */
  let waiting: Map<string, Answer>;
  const answer = (key: string, act_: (a: Answer) => void) => act(async () => act_(waiting.get(key)!));
  const pick = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));
  const selected = () => screen.getByRole("tab", { selected: true });
  const cachedIds = (sort: "best" | "new" | "old") => client.getQueryData<CommentList>(commentKeys.list("p1", sort))?.items.map((c) => c.id);

  beforeEach(async () => {
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, staleTime: 30_000 } });
    waiting = new Map();
    jest.mocked(api.posts.comments).mockImplementation((_, sort, cursor) =>
      sort === "best" && !cursor
        ? Promise.resolve(pageOf("best"))
        : new Promise((resolve, reject) => waiting.set([sort, cursor].filter(Boolean).join(" "), { resolve, reject }))
    );
  });
  const open = async () => {
    await renderPost();
    await screen.findByText("best 1");
  };

  it("keeps the old comments until the new ones come, and asks for no further page meanwhile", async () => {
    await open();
    await pick("New");
    expect(selected()).toHaveAccessibleName("New");
    expect(screen.getByText("best 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Loading comments")).toBeOnTheScreen();
    await reachEnd();
    expect(api.posts.comments).toHaveBeenCalledTimes(2);

    await answer("new", (a) => a.resolve(pageOf("new")));
    expect(screen.getByText("new 1")).toBeOnTheScreen();
    expect(screen.queryByText("best 1")).toBeNull();
    expect(screen.queryByLabelText("Loading comments")).toBeNull();
    await reachEnd();
    expect(api.posts.comments).toHaveBeenLastCalledWith("p1", "new", "new-2");
  });

  it("goes back to the old sort when the new one fails, and can try it again", async () => {
    await open();
    await pick("New");
    await answer("new", (a) => a.reject(new ApiRequestError("INTERNAL", "Server trouble", 500)));
    expect(selected()).toHaveAccessibleName("Best");
    expect(screen.getByText("best 1")).toBeOnTheScreen();
    expect(screen.getByText("Server trouble")).toBeOnTheScreen();

    await pick("New");
    await answer("new", (a) => a.resolve(pageOf("new")));
    expect(selected()).toHaveAccessibleName("New");
    expect(screen.getByText("new 1")).toBeOnTheScreen();
  });

  it("ends on the last of two quick picks, even when the first fails later", async () => {
    await open();
    await pick("New");
    await pick("Old");
    await answer("old", (a) => a.resolve(pageOf("old")));
    await answer("new", (a) => a.reject(new ApiRequestError("INTERNAL", "Server trouble", 500)));
    expect(selected()).toHaveAccessibleName("Old");
    expect(screen.getByText("old 1")).toBeOnTheScreen();
    expect(screen.queryByText("Server trouble")).toBeNull();
  });

  it("cancels when the current sort is picked again", async () => {
    await open();
    await pick("New");
    await pick("Best");
    await answer("new", (a) => a.resolve(pageOf("new")));
    expect(selected()).toHaveAccessibleName("Best");
    expect(screen.getByText("best 1")).toBeOnTheScreen();
  });

  it("adds a page that comes late to the sort it was asked for", async () => {
    await open();
    await reachEnd();
    await pick("New");
    await answer("new", (a) => a.resolve(pageOf("new")));
    await answer("best best-2", (a) => a.resolve({ items: [makeComment({ id: "best3", body: "best 3" })], nextCursor: null }));
    expect(cachedIds("new")).toEqual(["new1", "new2"]);
    expect(cachedIds("best")).toEqual(["best1", "best2", "best3"]);
    expect(screen.queryByText("best 3")).toBeNull();
  });

  it("sorts on the spot when everything is loaded", async () => {
    jest.mocked(api.posts.comments).mockResolvedValue(pageOf("best", null));
    await open();
    await pick("New");
    expect(selected()).toHaveAccessibleName("New");
    expect(screen.getAllByText(/^best \d$/).map((n) => n.children.join(""))).toEqual(["best 2", "best 1"]);
    expect(api.posts.comments).toHaveBeenCalledTimes(1);
  });
});

describe("a linked comment (#419)", () => {
  const LINKED = "0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f";
  const root = makeComment({ id: "root", authorHandle: "host", body: "Who needs a partner?", replyCount: 9 });
  const early = makeComment({ id: "early", parentCommentId: "root", body: "Early reply", createdAt: "2026-12-01T10:01:00.000Z" });
  const linked = makeComment({ id: LINKED, parentCommentId: "root", body: "Late reply", createdAt: "2026-12-01T18:00:00.000Z" });
  const best = makeComment({ id: "best", body: "Best comment", upvotes: 90, isPinned: true });
  type Node = ReturnType<typeof screen.getByText>;
  const textOf = (node: Node | string): string => (typeof node === "string" ? node : node.children.map((c) => textOf(c as Node | string)).join(""));
  const bodies = () => screen.getAllByText(/^(Who needs a partner\?|Early reply|Late reply|Best comment)$/).map(textOf);
  const FIRST = ["Who needs a partner?", "Late reply", "Early reply", "Best comment"];
  const key = (sort: "best" | "new" = "best") => commentKeys.list("p1", sort, LINKED);
  const cached = (k: readonly unknown[]) => client.getQueryData<CommentList>(k)?.items.map((c) => c.id);

  beforeEach(() => {
    mockParams.comment = LINKED;
    jest.mocked(api.posts.comments).mockResolvedValue({ items: [best], nextCursor: null });
    jest.mocked(api.comments.thread).mockResolvedValue({ postId: "p1", path: ["root", LINKED], items: [root, linked, early] });
  });

  it("puts its conversation first, marks it, scrolls to it and moves the screen reader there", async () => {
    const scroll = jest.spyOn(FlatList.prototype, "scrollToIndex").mockImplementation(() => {});
    const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {});
    await renderPost();
    expect(await screen.findByText("Late reply")).toBeOnTheScreen();
    expect(bodies()).toEqual(FIRST);
    expect(screen.getAllByLabelText("Linked comment")).toHaveLength(1);
    await waitFor(() => expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ index: 1, animated: false })));
    await waitFor(() => expect(focus).toHaveBeenCalledWith(expect.anything(), "focus"));
    scroll.mockRestore();
    focus.mockRestore();
  });

  it("stays first in another sort", async () => {
    await renderPost();
    await screen.findByText("Late reply");
    await fireEvent.press(screen.getByRole("tab", { name: "New" }));
    await waitFor(() => expect(cached(key("new"))).toContain(LINKED));
    await waitFor(() => expect(bodies()).toEqual(FIRST));
    expect(client.getQueryData<CommentList>(key("new"))!.linked).toEqual(["root", LINKED]);
  });

  it("carries on after the early replies, and only in the list that asked", async () => {
    client.setQueryData(commentKeys.list("p1"), { items: [best], nextCursor: null, sent: [] });
    jest
      .mocked(api.comments.replies)
      .mockResolvedValue({ items: [makeComment({ id: "mid", parentCommentId: "root", body: "Middle reply", createdAt: "2026-12-01T12:00:00.000Z" })] });
    await renderPost();
    await fireEvent.press(await screen.findByRole("button", { name: "Show 7 more replies" }));
    expect(api.comments.replies).toHaveBeenCalledWith("root", "early");
    expect(await screen.findByText("Middle reply")).toBeOnTheScreen();
    expect(cached(commentKeys.list("p1"))).toEqual(["best"]);
  });

  it("adds a reply only to lists that have its parent", async () => {
    client.setQueryData(commentKeys.list("p1"), { items: [best], nextCursor: null, sent: [] });
    jest.mocked(api.posts.comment).mockResolvedValue(makeComment({ id: "mine", parentCommentId: LINKED, authorId: ME, authorHandle: "me", body: "Count me in" }));
    await renderPost();
    await fireEvent.press((await screen.findAllByRole("button", { name: "Reply to u/ada" }))[0]);
    await typeInto("Reply", "<html>\n<p>Count me in</p>\n</html>");
    await fireEvent.press(screen.getByRole("button", { name: "Send comment" }));
    expect(await screen.findByText("Count me in")).toBeOnTheScreen();
    expect(cached(key())).toContain("mine");
    expect(cached(commentKeys.list("p1"))).toEqual(["best"]);
  });

  it.each([
    ["is missing", () => jest.mocked(api.comments.thread).mockRejectedValue(new ApiRequestError("NOT_FOUND", "Gone", 404))],
    ["is on another post", () => jest.mocked(api.comments.thread).mockResolvedValue({ postId: "p2", path: [LINKED], items: [linked] })],
  ])("says so when it %s, and shows the normal list", async (_, arrange) => {
    arrange();
    await renderPost();
    expect(await screen.findByText("This comment doesn't exist or was removed.")).toBeOnTheScreen();
    expect(screen.getByText("Best comment")).toBeOnTheScreen();
    expect(screen.queryByText("Late reply")).toBeNull();
  });

  it("ignores something that can't be a comment", async () => {
    mockParams.comment = "nope";
    await renderPost();
    expect(await screen.findByText("Best comment")).toBeOnTheScreen();
    expect(api.comments.thread).not.toHaveBeenCalled();
    expect(screen.queryByText("This comment doesn't exist or was removed.")).toBeNull();
  });

  it("opens a comment's share sheet once its menu has closed (#491)", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    share.mockClear();
    closing.hold();
    await renderPost();
    await screen.findByText("Late reply");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[1]);
    await fireEvent.press(screen.getAllByRole("button", { name: "Share" }).at(-1)!);
    expect(share).not.toHaveBeenCalled();
    await act(async () => closing.finish());
    expect(share).toHaveBeenCalledTimes(1);
    closing.release();
  });

  it("shares the comment's own link", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await renderPost();
    await screen.findByText("Late reply");
    await fireEvent.press(screen.getAllByRole("button", { name: "More actions" })[1]);
    // The post has its own Share button, above.
    await fireEvent.press(screen.getAllByRole("button", { name: "Share" }).at(-1)!);
    expect(share.mock.lastCall![0]).toMatchObject({ url: expect.stringMatching(new RegExp(`/comments/p1/.+\\?comment=${LINKED}$`)) });
  });
});

describe("unsent comments (#428)", () => {
  const html = (inner: string) => `<html>\n<p>${inner}</p>\n</html>`;
  const mine = (id: string, body: string) => makeComment({ id, authorId: ME, authorHandle: "me", body, createdAt: "2026-12-01T14:00:00.000Z" });
  const refused = () => new ApiRequestError("FORBIDDEN", "You are muted.", 403);
  const api_ = (label: string) => screen.getByLabelText(label).props.editorApi as { html?: string; calls: unknown[][]; getHTML: () => Promise<string> };
  const shown = (label: string) => screen.getByLabelText(label).props.defaultValue as string;
  const press = async (name: string, at = 0) => fireEvent.press((await screen.findAllByRole("button", { name }))[at]);
  const reply = (to = "host") => press(`Reply to u/${to}`);
  const editMine = async () => {
    await press("More actions", 1);
    await press("Edit");
  };
  /** The user taps the field and types; the words aren't read yet. */
  const write = async (label: string, inner: string) => {
    await act(async () => screen.getByLabelText(label).props.onFocus());
    await typeInto(label, html(inner));
  };
  const paused = () => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 350))));
  /** A send that waits for the test to answer it. */
  const held = () => {
    let answer!: { resolve: (c: CommentData) => void; reject: (e: unknown) => void };
    jest.mocked(api.posts.comment).mockImplementationOnce(() => new Promise((resolve, reject) => (answer = { resolve, reject })));
    return { resolve: (c: CommentData) => act(async () => answer.resolve(c)), reject: (e: unknown) => act(async () => answer.reject(e)) };
  };
  /** The app around the post, which can be closed and opened again, or be open twice. */
  const app = (posts = 1) => (
    <TestProviders client={client}>
      <CommentDraftsProvider>
        {Array.from({ length: posts }, (_, i) => (
          <PostScreen key={i} />
        ))}
      </CommentDraftsProvider>
    </TestProviders>
  );
  const open = async () => {
    const view = await render(app());
    await screen.findByText("Thanks!");
    return {
      close: () => view.rerender(app(0)),
      reopen: async () => {
        await view.rerender(app());
        await screen.findByText("Thanks!");
      },
      twice: () => view.rerender(app(2)),
      redraw: () => view.rerender(app()),
    };
  };
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.mocked(useIsFocused).mockReturnValue(true);
  });
  const choose = (text: string) => act(async () => alert.mock.lastCall![2].find((b: { text: string }) => b.text === text).onPress?.());

  it("keeps a comment, its formatting and the last words when Reply is tapped", async () => {
    await open();
    await write("Comment", "Long <b>answer</b>");
    await reply();
    expect(shown("Reply")).not.toContain("answer");
    expect(api_("Reply").calls).toContainEqual(["focus"]);
    await press("Cancel");
    expect(shown("Comment")).toContain("Long <b>answer</b>");
    expect(api_("Comment").calls).not.toContainEqual(["focus"]);
    expect(alert).not.toHaveBeenCalled();
  });

  it("waits for words that are still being read when Reply is tapped", async () => {
    await open();
    await write("Comment", "Slow words");
    let answer!: (html: string) => void;
    const read = jest.fn(() => new Promise<string>((resolve) => (answer = resolve)));
    api_("Comment").getHTML = read;
    await paused();
    expect(read).toHaveBeenCalledTimes(1);
    await reply();
    await act(async () => answer(html("Slow words")));
    expect(screen.getByText("Replying to u/host")).toBeOnTheScreen();
    await press("Cancel");
    expect(shown("Comment")).toContain("Slow words");
  });

  it("keeps separate drafts for replies and edits", async () => {
    await open();
    await reply("host");
    await write("Reply", "to host");
    await reply("me");
    await write("Reply", "to me");
    await editMine();
    await write("Edit comment", "Thanks, all!");
    await reply("host");
    expect(shown("Reply")).toContain("to host");
    await reply("me");
    expect(shown("Reply")).toContain("to me");
    await editMine();
    expect(shown("Edit comment")).toContain("Thanks, all!");
    expect(alert).not.toHaveBeenCalled();
  });

  it("gives the text back when the post is opened again", async () => {
    const post = await open();
    await write("Comment", "Not sent yet");
    await paused();
    await post.close();
    await post.reopen();
    expect(shown("Comment")).toContain("Not sent yet");
    expect(api_("Comment").calls).not.toContainEqual(["focus"]);
  });

  it("reads the last words before going back, and still goes back when it can't", async () => {
    const guard = () => jest.mocked(usePreventRemove).mock.lastCall!;
    const back = async () => {
      const repeat = jest.fn();
      await act(async () => guard()[1]!({ repeat } as never));
      return repeat;
    };
    const post = await open();
    expect(guard()[0]).toBe(false);
    await write("Comment", "Last words");
    expect(guard()[0]).toBe(true);
    expect(await back()).toHaveBeenCalledTimes(1);
    await post.close();
    await post.reopen();
    expect(shown("Comment")).toContain("Last words");

    await write("Comment", "Unreadable");
    api_("Comment").getHTML = async () => Promise.reject(new Error("Failed to parse HTML"));
    expect(await back()).toHaveBeenCalledTimes(1);
    await post.close();
    await post.reopen();
    expect(shown("Comment")).toContain("Last words");
  });

  it("asks before X discards a reply, and not when there is nothing to lose", async () => {
    await open();
    await reply();
    await press("Cancel");
    expect(alert).not.toHaveBeenCalled();

    await reply();
    await write("Reply", "Half a reply");
    await press("Cancel");
    expect(alert).toHaveBeenCalledWith("Discard this reply?", "What you wrote won't be saved.", expect.any(Array));
    await choose("Keep editing");
    expect(api_("Reply").html).toContain("Half a reply");
    await press("Cancel");
    await choose("Discard");
    expect(screen.queryByText("Replying to u/host")).toBeNull();
    await reply();
    expect(shown("Reply")).not.toContain("Half");
  });

  it("asks before X discards a reply that was read just before the tap", async () => {
    await open();
    await reply();
    await write("Reply", "Half a reply");
    // Stop as soon as the counter shows the read text: the effect that keeps it hasn't run yet.
    while (!screen.queryByText("12/300")) await new Promise<void>((resolve) => setImmediate(() => resolve()));
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(alert).toHaveBeenCalledWith("Discard this reply?", "What you wrote won't be saved.", expect.any(Array));
    expect(screen.getByText("Replying to u/host")).toBeOnTheScreen();
  });

  it("asks before X discards an edit only when it changed something", async () => {
    await open();
    await editMine();
    await write("Edit comment", "Thanks!");
    await press("Cancel");
    expect(alert).not.toHaveBeenCalled();

    await editMine();
    await write("Edit comment", "Thanks a lot!");
    await press("Cancel");
    expect(alert).toHaveBeenCalledWith("Discard your changes?", "Your edits won't be saved.", expect.any(Array));
    await choose("Discard");
    await editMine();
    expect(shown("Edit comment")).toContain("Thanks!");
  });

  it("says when a comment failed after switching or leaving, and keeps it", async () => {
    const post = await open();
    let answer = held();
    await write("Comment", "Hello");
    await press("Send comment");
    await reply();
    await answer.reject(refused());
    expect(screen.getByText("Your comment wasn't sent. You are muted.")).toBeOnTheScreen();
    await press("Cancel");
    expect(shown("Comment")).toContain("Hello");
    expect(screen.getByText("You are muted.")).toBeOnTheScreen();

    answer = held();
    await reply();
    await write("Reply", "Hi host");
    await press("Send comment");
    await post.close();
    await answer.reject(refused());
    expect(screen.getByText("Your reply wasn't sent. You are muted.")).toBeOnTheScreen();
    await post.reopen();
    await reply();
    expect(shown("Reply")).toContain("Hi host");
  });

  it("tries again with the same key, and the next comment gets a new one (#369)", async () => {
    await open();
    const comment = jest.mocked(api.posts.comment);
    comment.mockRejectedValueOnce(refused()).mockResolvedValueOnce(mine("new", "Hello")).mockResolvedValueOnce(mine("new2", "Hello"));
    await write("Comment", "Hello");
    await press("Send comment");
    await screen.findByText("You are muted.");
    await press("Send comment");
    await waitFor(() => expect(commentCount()).toBe(4));
    expect(comment.mock.calls[1]).toEqual(comment.mock.calls[0]);
    await write("Comment", "Hello");
    await press("Send comment");
    await waitFor(() => expect(commentCount()).toBe(5));
    expect(comment.mock.calls[2]![1].clientKey).not.toBe(comment.mock.calls[0]![1].clientKey);
  });

  it("goes on editing the comment when the first try had worked and the text changed since (#369)", async () => {
    await open();
    jest.mocked(api.posts.comment).mockResolvedValue({ ...mine("first", "Hello"), draftChanged: true });
    jest.mocked(api.comments.edit).mockResolvedValue(mine("first", "Hello all"));
    await write("Comment", "Hello all");
    await press("Send comment");

    expect(await screen.findByText("Your first try was already posted. Save to update it with your changes.")).toBeOnTheScreen();
    expect(screen.getByText("Editing comment")).toBeOnTheScreen();
    expect(shown("Edit comment")).toContain("Hello all");
    expect(cachedComment("first").body).toBe("Hello");
    expect(commentCount()).toBe(4);
    expect(api.comments.edit).not.toHaveBeenCalled();

    await press("Save changes");
    await waitFor(() => expect(cachedComment("first").body).toBe("Hello all"));
    expect(api.comments.edit).toHaveBeenCalledWith("first", doc(p(text("Hello all"))));
    expect(shown("Comment")).not.toContain("Hello");
  });

  it("says so too when another screen covers the post", async () => {
    const post = await open();
    const answer = held();
    await write("Comment", "Hello");
    await press("Send comment");
    jest.mocked(useIsFocused).mockReturnValue(false);
    await post.redraw();
    await answer.reject(refused());
    expect(screen.getByText("Your comment wasn't sent. You are muted.")).toBeOnTheScreen();
  });

  it("leaves the reply being written alone when the comment before it is sent", async () => {
    await open();
    const answer = held();
    await write("Comment", "First");
    await press("Send comment");
    await reply();
    await write("Reply", "Second");
    const dismiss = jest.spyOn(KeyboardController, "dismiss").mockClear();
    await answer.resolve(mine("new", "First"));
    expect(await screen.findByText("First")).toBeOnTheScreen();
    expect(screen.getByText("Replying to u/host")).toBeOnTheScreen();
    expect(api_("Reply").html).toContain("Second");
    expect(dismiss).not.toHaveBeenCalled();
    await press("Cancel");
    await choose("Discard");
    expect(shown("Comment")).not.toContain("First");
  });

  it("closes a reply that is being sent without asking, and can't send it twice", async () => {
    await open();
    const answer = held();
    await reply();
    await write("Reply", "On its way");
    await press("Send comment");
    await press("Cancel");
    expect(alert).not.toHaveBeenCalled();
    await reply();
    expect(shown("Reply")).toContain("On its way");
    expect(screen.getByRole("button", { name: "Send comment" })).toBeDisabled();
    await answer.resolve(mine("new", "On its way"));
    expect(shown("Reply")).not.toContain("On its way");
    expect(api.posts.comment).toHaveBeenCalledTimes(1);
  });

  it("keeps what was typed while the comment was being sent", async () => {
    await open();
    const answer = held();
    await write("Comment", "One");
    await press("Send comment");
    await write("Comment", "One and two");
    await answer.resolve(mine("new", "One"));
    await paused();
    expect(api_("Comment").html).toContain("One and two");
    await reply();
    await press("Cancel");
    expect(shown("Comment")).toContain("One and two");
  });

  it("empties the bar when only the last read was missing", async () => {
    await open();
    const answer = held();
    await write("Comment", "One");
    await press("Send comment");
    await write("Comment", "One");
    await answer.resolve(mine("new", "One"));
    await paused();
    expect(shown("Comment")).not.toContain("One");
    expect(api_("Comment").html).toBeUndefined();
  });

  it("shows the same draft in two copies of a post, and none once it's sent", async () => {
    const post = await open();
    await write("Comment", "Shared");
    await paused();
    await post.twice();
    const fields = () => screen.getAllByLabelText("Comment");
    expect(fields()).toHaveLength(2);
    expect(fields()[1].props.defaultValue).toContain("Shared");

    await act(async () => fields()[1].props.onFocus());
    fields()[1].props.editorApi.html = html("Shared more");
    await act(async () => fields()[1].props.onChangeText({ nativeEvent: { value: "" } }));
    await paused();
    expect(fields()[0].props.defaultValue).toContain("Shared more");

    jest.mocked(api.posts.comment).mockResolvedValue(mine("new", "Shared more"));
    await press("Send comment", 1);
    for (const field of fields()) {
      expect(field.props.defaultValue).not.toContain("Shared");
      expect(field.props.editorApi.html).toBeUndefined();
    }
  });

  it("drops every draft when the account signs out, also when an answer comes later", async () => {
    const post = await open();
    const answer = held();
    await write("Comment", "Private words");
    await press("Send comment");
    const session = (id: string | null) =>
      jest.mocked(useSession).mockReturnValue({ status: id ? "signed-in" : "signed-out", user: id ? { id } : null } as ReturnType<typeof useSession>);
    session(null);
    await post.redraw();
    session("u-other");
    await post.redraw();
    expect(shown("Comment")).not.toContain("Private");
    await answer.reject(refused());
    expect(screen.queryByText(/You are muted/)).toBeNull();
    expect(shown("Comment")).not.toContain("Private");
    expect(screen.getByRole("button", { name: "Send comment" })).toBeDisabled();

    session(ME);
    await post.redraw();
    expect(shown("Comment")).not.toContain("Private");
  });
});
