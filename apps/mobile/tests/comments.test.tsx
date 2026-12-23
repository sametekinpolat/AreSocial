import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import type { CommentData, CommentList } from "@aresocial/shared/comments";
import { SIMPLIFIED_NOTICE } from "@aresocial/shared/rich-text/editor";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import PostScreen from "@/app/(app)/posts/[id]";
import { commentKeys } from "@/hooks/use-comments";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { makeComment, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: "p1" }),
  Stack: { Screen: () => null },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    posts: { get: jest.fn(), comments: jest.fn(), comment: jest.fn(), vote: jest.fn() },
    comments: { edit: jest.fn(), delete: jest.fn(), vote: jest.fn(), save: jest.fn(), replies: jest.fn() },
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
      <PostScreen />
    </TestProviders>
  );
const signedIn = (yes: boolean) =>
  jest.mocked(useSession).mockReturnValue({ status: yes ? "signed-in" : "signed-out", user: yes ? { id: ME } : null } as ReturnType<typeof useSession>);
const cachedComment = (id: string) => client.getQueryData<CommentList>(commentKeys.list("p1"))!.items.find((c) => c.id === id)!;
const commentCount = () => client.getQueryData<typeof post>(postKeys.post("p1"))!.commentCount;

beforeEach(() => {
  jest.clearAllMocks();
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

  it("loads the next page of comments in the same sort", async () => {
    jest
      .mocked(api.posts.comments)
      .mockResolvedValueOnce({ items: [thread[0]], nextCursor: "next" })
      .mockResolvedValueOnce({ items: [makeComment({ id: "z", body: "Page two" })], nextCursor: null });
    await renderPost();
    await fireEvent.press(await screen.findByRole("button", { name: "Load more comments" }));
    expect(api.posts.comments).toHaveBeenLastCalledWith("p1", "best", "next");
    expect(await screen.findByText("Page two")).toBeOnTheScreen();
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Load more comments" })).toBeNull();
  });
});
