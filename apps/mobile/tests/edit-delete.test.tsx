import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { router, usePreventRemove } from "expo-router";
import type { Page } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import type { FeedPostData } from "@aresocial/shared/posts";
import { SIMPLIFIED_NOTICE, docToEditorHtml } from "@aresocial/shared/rich-text/editor";
import type { RichTextBlock, RichTextDoc } from "@aresocial/shared/rich-text/schema";
import ComposeScreen from "@/app/(app)/compose";
import { PostOptions } from "@/components/post/post-options";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";
import { makePost } from "./fixtures";

const mockParams: { edit?: string } = {};
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  usePathname: () => "/",
}));
jest.mock("@/lib/api", () => ({
  api: {
    me: { communities: jest.fn() },
    communities: { settings: { flairs: jest.fn() } },
    posts: { get: jest.fn(), create: jest.fn(), edit: jest.fn(), delete: jest.fn() },
    linkPreviews: { request: jest.fn(), get: jest.fn() },
  },
}));
jest.mock("@/lib/uploads", () => ({ uploader: { upload: jest.fn() }, pickPhotos: jest.fn() }));
const mockSession = { status: "signed-in", user: { id: "u-ada", username: "ada", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const getPost = jest.mocked(api.posts.get);
const editPost = jest.mocked(api.posts.edit);
const deletePost = jest.mocked(api.posts.delete);
const flairs = jest.mocked(api.communities.settings.flairs);
const preventRemove = jest.mocked(usePreventRemove);

const photoPost = makePost({
  id: "p1",
  title: "Sunset walk",
  authorId: "u-ada",
  communityName: "art",
  media: { kind: "photos", photos: [{ id: "m1", url: "https://cdn/m1.jpg", alt: null, caption: "Pier", width: 800, height: 600 }] },
});

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const button = (name: string) => screen.getByRole("button", { name });
/** The feed's cached pages, as the lists read them. */
const feedTitles = () =>
  client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed)!.pages.flatMap((p) => p.items.map((i) => i.title));
/** Presses an Alert button, as the native dialog would. */
const pressAlert = async (text: string) => {
  const choice = (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === text)!;
  await act(async () => choice.onPress?.());
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert");
  client = testQueryClient();
  mockSession.status = "signed-in";
  mockParams.edit = "p1";
  getPost.mockResolvedValue(photoPost);
  editPost.mockImplementation(async (_id, input) => ({ ...photoPost, title: input.title }));
  deletePost.mockResolvedValue(undefined);
  client.setQueryData(postKeys.feed, { pages: [{ items: [photoPost, makePost({ id: "p2", title: "Other" })], nextCursor: null }], pageParams: [undefined] });
  flairs.mockResolvedValue({ flairs: [], required: false });
});

describe("editing a post with something newer than the app (#444)", () => {
  it("sends you to the website instead of dropping it", async () => {
    getPost.mockResolvedValue(makePost({ id: "p1", authorId: "u-ada", content: { type: "doc", content: [{ type: "poll" }] } as never }));
    await wrap(<ComposeScreen />);
    expect(await screen.findByText("Edit this post on the website")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(editPost).not.toHaveBeenCalled();
  });
});

describe("editing a post's flair (#320)", () => {
  const EXAM = { id: "f1", name: "Exam", colorHex: "#FF4A47" };
  const retiredPost = makePost({ id: "p1", title: "Old notes", authorId: "u-ada", communityName: "art", flair: { id: "f-old", name: "Old", colorHex: null } });
  const radio = (name: string) => screen.getByRole("radio", { name });

  beforeEach(() => {
    getPost.mockResolvedValue(retiredPost);
    editPost.mockImplementation(async () => retiredPost);
    flairs.mockResolvedValue({ flairs: [EXAM], required: true });
  });

  it("keeps a retired flair as a choice, and leaves the flair out when it didn't change", async () => {
    await wrap(<ComposeScreen />);
    expect(await screen.findByRole("radio", { name: "Old" })).toBeChecked();
    expect(flairs).toHaveBeenCalledWith("art");
    expect(radio("Exam")).not.toBeChecked();
    // Required, and the post has one: no None.
    expect(screen.queryByRole("radio", { name: "None" })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Old notes, updated");
    await fireEvent.press(button("Save"));
    await waitFor(() => expect(editPost).toHaveBeenCalled());
    expect(editPost.mock.lastCall![1]).not.toHaveProperty("flairId");
  });

  it("sends the new flair when it changed", async () => {
    await wrap(<ComposeScreen />);
    await fireEvent.press(await screen.findByRole("radio", { name: "Exam" }));
    await fireEvent.press(button("Save"));
    await waitFor(() => expect(editPost).toHaveBeenCalledWith("p1", expect.objectContaining({ flairId: "f1" })));
  });

  it("can remove an optional flair", async () => {
    flairs.mockResolvedValue({ flairs: [EXAM], required: false });
    await wrap(<ComposeScreen />);
    await fireEvent.press(await screen.findByRole("radio", { name: "None" }));
    await fireEvent.press(button("Save"));
    await waitFor(() => expect(editPost).toHaveBeenCalledWith("p1", expect.objectContaining({ flairId: null })));
  });
});

describe("editing a post", () => {
  it("waits for the full post when only a list's excerpt is cached (#206)", async () => {
    const listCard = { ...photoPost, content: null, body: null, excerpt: "Bring your notes." };
    client.setQueryData(postKeys.feed, { pages: [{ items: [listCard], nextCursor: null }], pageParams: [undefined] });
    let resolve!: (post: FeedPostData) => void;
    getPost.mockReturnValue(new Promise((r) => (resolve = r)));
    await wrap(<ComposeScreen />);
    // Still loading: no editor that would start from an empty body.
    expect(screen.queryByLabelText("Post title")).toBeNull();
    await act(async () => resolve(photoPost));
    expect((await screen.findByLabelText("Post title")).props.value).toBe("Sunset walk");
  });

  it("opens with the post, in its community, and saves only what changed", async () => {
    await wrap(<ComposeScreen />);
    expect(await screen.findByText("Edit post")).toBeTruthy();
    expect(screen.getByLabelText("Post title").props.value).toBe("Sunset walk");
    expect(screen.getByText("c/art")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Community: c\/art/ }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText("Edit caption of Photo 1")).toBeTruthy();
    expect(preventRemove.mock.lastCall![0]).toBe(false); // nothing changed yet

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Sunset walk, day two");
    expect(preventRemove.mock.lastCall![0]).toBe(true);
    await fireEvent.press(button("Save"));

    await waitFor(() => expect(editPost).toHaveBeenCalled());
    const [id, input] = editPost.mock.lastCall!;
    expect(id).toBe("p1");
    expect(input).toMatchObject({ title: "Sunset walk, day two" });
    // A text-only edit leaves the photos alone.
    expect(input).not.toHaveProperty("media");
    expect(await screen.findByText("Post updated")).toBeTruthy();
    expect(feedTitles()[0]).toBe("Sunset walk, day two");
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it("saves media that was removed", async () => {
    await wrap(<ComposeScreen />);
    await fireEvent.press(await screen.findByLabelText("Remove Photo 1"));
    await fireEvent.press(button("Save"));
    await waitFor(() => expect(editPost).toHaveBeenCalledWith("p1", expect.objectContaining({ media: null })));
  });

  it("keeps the changes when saving fails", async () => {
    editPost.mockRejectedValue(new ApiRequestError("INVALID", "Post content is too long.", 400));
    await wrap(<ComposeScreen />);
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "New title");
    await fireEvent.press(button("Save"));
    expect(await screen.findByText("Post content is too long.")).toBeTruthy();
    expect(screen.getByLabelText("Post title").props.value).toBe("New title");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("won't edit someone else's post", async () => {
    getPost.mockResolvedValue({ ...photoPost, authorId: "u-maya" });
    await wrap(<ComposeScreen />);
    expect(await screen.findByText("You can only edit your own posts")).toBeTruthy();
  });
});

describe("editing a post written on the web (#434)", () => {
  const p = (text: string): RichTextBlock => ({ type: "paragraph", content: [{ type: "text", text }] });
  const table: RichTextBlock = { type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [p("42 cm")] }] }] };
  const steps: RichTextBlock = {
    type: "orderedList",
    attrs: { start: 3 },
    content: [{ type: "listItem", content: [p("Measure"), { type: "bulletList", content: [{ type: "listItem", content: [p("twice")] }] }] }],
  };
  const guide: RichTextDoc = {
    type: "doc",
    content: [
      p("Lab guide"),
      steps,
      { type: "blockquote", content: [p("Results"), table] },
      { type: "codeBlock", attrs: { language: "py" }, content: [{ type: "text", text: "if x:\n    run()" }] },
    ],
  };
  const guidePost = makePost({ ...photoPost, content: guide });
  const EXAM = { id: "f1", name: "Exam", colorHex: "#FF4A47" };
  const save = async () => {
    await fireEvent.press(button("Save"));
    await waitFor(() => expect(editPost).toHaveBeenCalled());
    return editPost.mock.lastCall![1];
  };
  /** The body field reports a text change, with this HTML. */
  const report = async (html: string, i = 0) => {
    const field = screen.getAllByTestId("editor-text")[i];
    (field.props.editorApi as { html?: string }).html = html;
    await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
  };
  const opened = docToEditorHtml(guide.content.slice(0, 2));

  beforeEach(async () => {
    getPost.mockResolvedValue(guidePost);
    flairs.mockResolvedValue({ flairs: [EXAM], required: false });
    await wrap(<ComposeScreen />);
    await screen.findByText("42 cm");
    // The real field reports its text once it has loaded.
    await report(opened);
  });

  it("has nothing to discard until something changes", async () => {
    await act(async () => new Promise((r) => setTimeout(r, 350)));
    expect(preventRemove.mock.lastCall![0]).toBe(false);
  });

  it("sends the body as it was when only the title changed", async () => {
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Lab guide, fixed");
    expect((await save()).content).toEqual(guide);
  });

  it("sends the body as it was when only the flair changed", async () => {
    await fireEvent.press(await screen.findByRole("radio", { name: "Exam" }));
    expect(await save()).toMatchObject({ flairId: "f1", content: guide });
  });

  it("sends the body as it was when only the photos changed", async () => {
    await fireEvent.press(screen.getByLabelText("Remove Photo 1"));
    expect(await save()).toMatchObject({ media: null, content: guide });
  });

  it("changes only the part that was edited", async () => {
    await report(opened.replace("Lab guide", "The lab guide"));
    expect((await save()).content).toEqual({ type: "doc", content: [p("The lab guide"), ...guide.content.slice(1)] });
    expect(screen.queryByText(SIMPLIFIED_NOTICE)).toBeNull();
  });

  it("says when an edit simplifies formatting", async () => {
    await report(opened.replace("twice", "three times"));
    expect(await screen.findByText(SIMPLIFIED_NOTICE)).toBeOnTheScreen();
    expect((await save()).content!.content[1]).toMatchObject({ type: "orderedList", attrs: { start: 3 } });
  });
});

describe("post options", () => {
  it("offer Edit and Delete only to the author", async () => {
    await wrap(<PostOptions post={{ ...photoPost, authorId: "u-maya", authorUsername: "maya" }} />);
    await fireEvent.press(button("Post options"));
    expect(screen.queryByRole("button", { name: "Edit post" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete post" })).toBeNull();
    expect(button("Report post")).toBeTruthy();
  });

  it("are hidden from guests", async () => {
    mockSession.status = "signed-out";
    await wrap(<PostOptions post={photoPost} />);
    expect(screen.queryByRole("button", { name: "Post options" })).toBeNull();
  });

  it("open the post in the editor", async () => {
    await wrap(<PostOptions post={photoPost} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Edit post"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/compose", params: { edit: "p1" } });
  });

  it("ask before deleting, and Cancel keeps the post", async () => {
    await wrap(<PostOptions post={photoPost} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Delete post"));
    expect(Alert.alert).toHaveBeenCalledWith("Delete post?", "This can't be undone.", expect.any(Array));
    await pressAlert("Cancel");
    expect(deletePost).not.toHaveBeenCalled();
    expect(feedTitles()).toContain("Sunset walk");
  });

  it("say that an announcement's event goes too, and reload the community (#411)", async () => {
    const event = { id: "e1", startTime: "2030-01-01T10:00:00Z", endTime: "2030-01-01T12:00:00Z", participantCount: 0, isParticipating: false };
    client.setQueryData(["community", "photography"], {});
    await wrap(<PostOptions post={{ ...photoPost, event }} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Delete post"));
    expect(Alert.alert).toHaveBeenCalledWith("Delete post?", "Its event is taken down too. This can't be undone.", expect.any(Array));
    await pressAlert("Delete");
    await waitFor(() => expect(client.getQueryState(["community", "photography"])?.isInvalidated).toBe(true));
  });

  it("delete the post from every list and leave its page", async () => {
    const onDeleted = jest.fn();
    await wrap(<PostOptions post={photoPost} onDeleted={onDeleted} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Delete post"));
    await pressAlert("Delete");

    expect(deletePost).toHaveBeenCalledWith("p1");
    expect(await screen.findByText("Post deleted")).toBeTruthy();
    expect(feedTitles()).toEqual(["Other"]);
    expect(onDeleted).toHaveBeenCalled();
  });
});
