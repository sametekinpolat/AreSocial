import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router, usePreventRemove } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import ComposeScreen from "@/app/(app)/compose";
import { ComposePrompt } from "@/components/composer/compose-prompt";
import { useCreatePost } from "@/components/layout/nav-items";
import { useMembership } from "@/hooks/use-communities";
import { myCommunitiesKey } from "@/hooks/use-my-communities";
import { api } from "@/lib/api";
import { pickPhotos, uploader } from "@/lib/uploads";
import { closing } from "./mocks/modal";
import { TestProviders, testQueryClient } from "./providers";
import { makePost } from "./fixtures";
import type { AppConfig } from "@aresocial/shared/university";
import { DEFAULT_UPLOAD_SWITCHES } from "@aresocial/shared/upload-switches";

const mockParams: { community?: string } = {};
const mockDispatch = jest.fn();
const mockPath = { current: "/" };
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ dispatch: mockDispatch }),
  usePreventRemove: jest.fn(),
  usePathname: () => mockPath.current,
}));
jest.mock("@/lib/api", () => ({
  api: {
    config: jest.fn(),
    me: { communities: jest.fn() },
    communities: { setMembership: jest.fn(), settings: { flairs: jest.fn() } },
    posts: { create: jest.fn(), edit: jest.fn() },
    linkPreviews: { request: jest.fn(), get: jest.fn() },
  },
}));
jest.mock("@/lib/uploads", () => ({ uploader: { upload: jest.fn() }, pickPhotos: jest.fn() }));
const mockSession = { status: "signed-in", user: { username: "ada", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const communities = jest.mocked(api.me.communities);
const config = jest.mocked(api.config);
const appConfig = (uploads: Partial<AppConfig["uploads"]> = {}): AppConfig => ({
  universityEmailDomains: ["istanbularel.edu.tr"],
  staffEmailDomains: [],
  uploads: { ...DEFAULT_UPLOAD_SWITCHES, ...uploads },
});
const create = jest.mocked(api.posts.create);
const flairs = jest.mocked(api.communities.settings.flairs);
const setMembership = jest.mocked(api.communities.setMembership);
const EXAM = { id: "f1", name: "Exam", colorHex: "#FF4A47" };
const EVENT = { id: "f2", name: "Event", colorHex: null };
const upload = jest.mocked(uploader.upload);
const pick = jest.mocked(pickPhotos);
const preventRemove = jest.mocked(usePreventRemove);

let client: QueryClient;
const renderComposer = () => render(<TestProviders client={client}>{<ComposeScreen />}</TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });

/** The body field: the user types, then the editor reads it on Post. */
async function typeBody(html: string) {
  const field = screen.getAllByTestId("editor-text")[0];
  (field.props.editorApi as { html?: string }).html = html;
  await act(async () => field.props.onChangeText({ nativeEvent: { value: "" } }));
}
/** Whether leaving now would ask first, and what asking does. */
const guard = () => preventRemove.mock.lastCall!;

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockSession.status = "signed-in";
  delete mockParams.community;
  communities.mockResolvedValue([
    { id: "c-study", name: "study" },
    { id: "c-art", name: "art" },
  ]);
  create.mockResolvedValue(makePost({ id: "new", communityName: "study" }));
  config.mockResolvedValue(appConfig());
  flairs.mockResolvedValue({ flairs: [], required: false });
});

describe("composer", () => {
  it("posts to the community it was opened from, then closes", async () => {
    mockParams.community = "study";
    await renderComposer();
    expect(await screen.findByText("c/study")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips\nfor Friday");
    await typeBody("<html>\n<p>Bring <b>coffee</b></p>\n</html>");
    await fireEvent.press(button("Post"));

    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({
      communityId: "c-study",
      clientKey: expect.any(String),
      title: "Exam tips for Friday",
      bodyLength: 12,
      content: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Bring " }, { type: "text", text: "coffee", marks: [{ type: "bold" }] }] }],
      },
    });
    expect(await screen.findByText("Your post is now live in the feed.")).toBeTruthy();
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it("asks for a community, and lets you pick one you joined", async () => {
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Hello all");
    await fireEvent.press(button("Post"));
    expect(screen.getByText("Pick a community to post in.")).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    await fireEvent.press(button("Choose community"));
    await fireEvent.press(screen.getByText("c/art"));
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ communityId: "c-art", title: "Hello all" })));
  });

  it("waits for a real title", async () => {
    mockParams.community = "study";
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Hi");
    expect(button("Post").props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("says why posting failed and keeps the draft", async () => {
    mockParams.community = "study";
    create.mockRejectedValue(new ApiRequestError("RATE_LIMITED", "You're posting too fast.", 429));
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    expect(await screen.findByText("You're posting too fast.")).toBeTruthy();
    expect(screen.getByLabelText("Post title").props.value).toBe("Exam tips");
    expect(router.back).not.toHaveBeenCalled();
  });

  it("tries again with the same key, and a new post gets a new one (#369)", async () => {
    mockParams.community = "study";
    create.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    const { unmount } = await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    await screen.findByText("No connection.");
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);

    await unmount();
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(3));
    expect(create.mock.calls[2]![0].clientKey).not.toBe(create.mock.calls[0]![0].clientKey);
  });

  it("goes on editing the post when the first try had worked and the draft changed since (#369)", async () => {
    mockParams.community = "study";
    const saved = makePost({ id: "first", title: "Exam tips", communityName: "study", body: null, content: null });
    create.mockResolvedValue({ ...saved, draftChanged: true });
    jest.mocked(api.posts.edit).mockResolvedValue({ ...saved, title: "Exam tips, part 2" });
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips, part 2");
    await fireEvent.press(button("Post"));

    expect(await screen.findByText("Your first try was already posted. Save to update it with your changes.")).toBeTruthy();
    expect(screen.getByLabelText("Post title").props.value).toBe("Exam tips, part 2");
    expect(api.posts.edit).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();

    await fireEvent.press(button("Save"));
    await waitFor(() => expect(api.posts.edit).toHaveBeenCalledWith("first", expect.objectContaining({ title: "Exam tips, part 2" })));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("says that the first try's post stays in its community (#369)", async () => {
    mockParams.community = "art";
    create.mockResolvedValue({ ...makePost({ id: "first", communityName: "study" }), draftChanged: true });
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    expect(await screen.findByText(/already posted in c\/study, and a post can't move/)).toBeTruthy();
    expect(screen.getByText("c/study")).toBeTruthy();
    expect(screen.queryByText("c/art")).toBeNull();
  });

  it.each([
    ["Choose from library", "library"],
    ["Take a photo", "camera"],
  ])("opens the picker for \"%s\" once the sheet has closed (#491)", async (choice, source) => {
    mockParams.community = "study";
    pick.mockResolvedValue({ denied: true });
    closing.hold();
    await renderComposer();
    await screen.findByLabelText("Post title");
    await fireEvent.press(button("Photo"));
    await fireEvent.press(button(choice));
    expect(pick).not.toHaveBeenCalled();
    await act(async () => closing.finish());
    expect(pick).toHaveBeenCalledWith(source, 20);
    expect(await screen.findAllByText("Allow camera access in Settings to take a photo.", { includeHiddenElements: true })).toHaveLength(1);
    closing.release();
  });

  it("uploads photos as they're picked and posts them once ready", async () => {
    mockParams.community = "study";
    let finish!: (v: { mediaId: string; url: string }) => void;
    upload.mockImplementation((_file, _purpose, options) => {
      options?.onState?.({ status: "uploading", progress: 0.4 });
      return new Promise((resolve) => (finish = resolve));
    });
    pick.mockResolvedValue({
      files: [
        { uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg", size: 1000 },
        { uri: "file:///b.pdf", name: "b.pdf", type: "application/pdf", size: 1000 },
      ],
    });
    await renderComposer();
    await fireEvent.changeText(await screen.findByLabelText("Post title"), "Sunset");
    await fireEvent.press(button("Photo"));
    await act(async () => fireEvent.press(button("Choose from library")));

    expect(pick).toHaveBeenCalledWith("library", 20);
    expect(screen.getByText("Some files were skipped (photos only, up to 15 MB each).")).toBeTruthy();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Photo 1: uploading, 40%")).toBeTruthy();
    // Posting waits for the upload.
    expect(button("Post").props.accessibilityState).toMatchObject({ disabled: true });
    // One media kind per post.
    expect(button("Link embed").props.accessibilityState).toMatchObject({ disabled: true });

    await act(async () => finish({ mediaId: "m-1", url: "https://cdn/a.jpg" }));
    await fireEvent.press(button("Post"));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(expect.objectContaining({ media: { kind: "photos", uploadIds: ["m-1"], captions: [""] } }))
    );
  });

  it("follows the upload switches from the server (#331)", async () => {
    config.mockResolvedValue(appConfig({ photos: { state: "maintenance", message: "Back by 18:00." } }));
    await renderComposer();
    expect(await screen.findByText("Photo uploads are paused for maintenance. Back by 18:00.")).toBeTruthy();
    expect(button("Photo (Paused)").props.accessibilityState).toMatchObject({ disabled: true });
    // Video is off by default: just "Soon", no notice.
    expect(button("Video (Soon)").props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.queryByText(/Video posts are coming soon/)).toBeNull();
  });

  it("asks the server for the switches each time it opens", async () => {
    config.mockResolvedValue(appConfig({ photos: { state: "off", message: null } }));
    const first = await renderComposer();
    await waitFor(() => expect(button("Photo (Unavailable)").props.accessibilityState).toMatchObject({ disabled: true }));
    await first.unmount();

    config.mockResolvedValue(appConfig({}));
    await renderComposer();
    await waitFor(() => expect(button("Photo").props.accessibilityState).toMatchObject({ disabled: false }));
  });

  it("asks before throwing a draft away", async () => {
    jest.spyOn(Alert, "alert");
    mockParams.community = "study";
    await renderComposer();
    await screen.findByLabelText("Post title");
    expect(guard()[0]).toBe(false); // nothing written: leaves at once

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Half a thought");
    expect(guard()[0]).toBe(true);
    const action = { type: "GO_BACK" };
    await act(async () => guard()[1]!({ data: { action } } as never));
    expect(Alert.alert).toHaveBeenCalledWith("Discard this post?", "What you wrote won't be saved.", expect.any(Array));

    const discard = jest.mocked(Alert.alert).mock.lastCall![2]!.find((b) => b.text === "Discard")!;
    await act(async () => discard.onPress!());
    expect(guard()[0]).toBe(false);
    expect(mockDispatch).toHaveBeenCalledWith(action);
  });

  it("explains when you haven't joined a community yet", async () => {
    communities.mockResolvedValue([]);
    await renderComposer();
    expect(await screen.findByText("Join a community first")).toBeTruthy();
  });
});

describe("composer flairs (#320)", () => {
  const radio = (name: string) => screen.getByRole("radio", { name });

  it("offers the community's flairs with None, and sends the one picked", async () => {
    mockParams.community = "study";
    flairs.mockResolvedValue({ flairs: [EXAM, EVENT], required: false });
    await renderComposer();
    expect(await screen.findByText("(optional)")).toBeOnTheScreen();
    expect(flairs).toHaveBeenCalledWith("study");
    expect(radio("None")).toBeChecked();

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await fireEvent.press(radio("Exam"));
    expect(radio("Exam")).toBeChecked();
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ communityId: "c-study", flairId: "f1" })));
  });

  it("sends no flair when None is left picked", async () => {
    mockParams.community = "study";
    flairs.mockResolvedValue({ flairs: [EXAM], required: false });
    await renderComposer();
    await screen.findByText("(optional)");
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.lastCall![0]).not.toHaveProperty("flairId");
  });

  it("needs a flair when the community requires one: no None, Post waits", async () => {
    mockParams.community = "study";
    flairs.mockResolvedValue({ flairs: [EXAM, EVENT], required: true });
    await renderComposer();
    expect(await screen.findByLabelText("Flair (required)")).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "None" })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    expect(button("Post")).toBeDisabled();
    await fireEvent.press(radio("Event"));
    expect(button("Post")).toBeEnabled();
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ flairId: "f2" })));
  });

  it("forgets the flair when switching communities, and loads the new one's", async () => {
    mockParams.community = "study";
    flairs.mockImplementation(async (name) => (name === "study" ? { flairs: [EXAM], required: false } : { flairs: [EVENT], required: false }));
    await renderComposer();
    await fireEvent.press(await screen.findByRole("radio", { name: "Exam" }));

    await fireEvent.press(button("Community: c/study. Change"));
    await fireEvent.press(screen.getByText("c/art"));
    expect(await screen.findByRole("radio", { name: "Event" })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Exam" })).toBeNull();
    expect(radio("None")).toBeChecked();
  });

  it("shows nothing for a community without flairs", async () => {
    mockParams.community = "study";
    await renderComposer();
    await screen.findByLabelText("Post title");
    await waitFor(() => expect(flairs).toHaveBeenCalled());
    expect(screen.queryByText("Flair")).toBeNull();
  });
});

describe("a background refresh while writing (#374)", () => {
  const STUDY = { id: "c-study", name: "study" };
  let settle: { resolve: (list: (typeof STUDY)[]) => void; reject: (e: Error) => void };
  const listStatus = () => client.getQueryState(myCommunitiesKey);

  /** Opens the composer from a cached list, with its refresh still running. */
  async function openFromCache() {
    mockParams.community = "study";
    client.setQueryData(myCommunitiesKey, [STUDY]);
    communities.mockImplementation(() => new Promise((resolve, reject) => (settle = { resolve, reject })));
    await renderComposer();
    expect(communities).toHaveBeenCalledTimes(1);
  }

  it.each([
    ["a timeout", new ApiRequestError("NETWORK", "AreSocial is taking too long to answer. Check your connection and try again.", 0)],
    ["no connection", new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0)],
    ["a server error", new ApiRequestError("INTERNAL", "Something went wrong.", 500)],
  ])("keeps the whole draft after %s, and still posts it", async (_, failure) => {
    flairs.mockResolvedValue({ flairs: [EXAM, EVENT], required: false });
    let finish!: (v: { mediaId: string; url: string }) => void;
    let signal: AbortSignal | undefined;
    upload.mockImplementation((_file, _purpose, options) => {
      signal = options?.signal;
      options?.onState?.({ status: "uploading", progress: 0.4 });
      return new Promise((resolve) => (finish = resolve));
    });
    pick.mockResolvedValue({ files: [{ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg", size: 1000 }] });
    await openFromCache();
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await typeBody("<html>\n<p>Bring coffee</p>\n</html>");
    await fireEvent.press(await screen.findByRole("radio", { name: "Exam" }));
    await fireEvent.press(button("Photo"));
    await act(async () => fireEvent.press(button("Choose from library")));
    await fireEvent.press(button(/^Add a caption to/));
    await fireEvent.changeText(screen.getByLabelText("Caption"), "My notes");
    await fireEvent.press(button("Save caption"));

    await act(async () => settle.reject(failure));
    await waitFor(() => expect(listStatus()?.status).toBe("error"));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));

    expect(screen.queryByText("Couldn't load your communities")).toBeNull();
    expect(screen.getByLabelText("Post title")).toHaveProp("value", "Exam tips");
    expect(screen.getByLabelText(/uploading, 40%/)).toBeOnTheScreen();
    expect(signal?.aborted ?? false).toBe(false);
    expect(guard()[0]).toBe(true); // closing still asks

    await act(async () => finish({ mediaId: "m-1", url: "https://cdn/a.jpg" }));
    await fireEvent.press(button("Post"));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          communityId: "c-study",
          title: "Exam tips",
          bodyLength: 12,
          flairId: "f1",
          media: { kind: "photos", uploadIds: ["m-1"], captions: ["My notes"] },
        })
      )
    );
  });

  it("keeps the draft when the new list is empty, and shows why the server refuses the post", async () => {
    create.mockRejectedValue(new ApiRequestError("FORBIDDEN", "This community is closed.", 403));
    await openFromCache();
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await act(async () => settle.resolve([]));
    await waitFor(() => expect(client.getQueryData(myCommunitiesKey)).toEqual([]));
    await act(() => new Promise((drawn) => setTimeout(drawn, 0)));

    expect(screen.queryByText("Join a community first")).toBeNull();
    await fireEvent.press(button("Community: c/study. Change"));
    expect(screen.getByText("There are no communities you can post in right now.")).toBeOnTheScreen();

    await fireEvent.press(button("Post"));
    expect(await screen.findByText("This community is closed.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Post title")).toHaveProp("value", "Exam tips");
  });

  it("shows the error with nothing loaded, and opens after trying again", async () => {
    communities.mockRejectedValueOnce(new ApiRequestError("NETWORK", "Can't reach AreSocial. Check your connection and try again.", 0));
    await renderComposer();
    expect(await screen.findByText("Couldn't load your communities")).toBeOnTheScreen();
    await fireEvent.press(button("Try again"));
    expect(await screen.findByLabelText("Post title")).toBeOnTheScreen();
  });
});

describe("opened before the new community is in your list (#490)", () => {
  const STUDY = { id: "c-study", name: "study" };
  const ART = { id: "c-art", name: "art" };
  let arrive: (list: (typeof STUDY)[]) => Promise<void>;

  /** Opens the composer from c/study with an old list, its refresh still running. */
  async function openWith(old: (typeof STUDY)[]) {
    mockParams.community = "study";
    client.setQueryData(myCommunitiesKey, old);
    communities.mockImplementation(
      () => new Promise((resolve) => (arrive = (list) => act(async () => resolve(list))))
    );
    await renderComposer();
  }

  it("picks it when the list arrives, with its flairs and what you wrote", async () => {
    flairs.mockResolvedValue({ flairs: [EXAM, EVENT], required: false });
    await openWith([ART]);
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    expect(screen.getByText("Pick a community to post in.")).toBeOnTheScreen();

    await arrive([STUDY, ART]);
    expect(await screen.findByText("c/study")).toBeOnTheScreen();
    expect(screen.queryByText("Pick a community to post in.")).toBeNull();
    expect(screen.getByLabelText("Post title")).toHaveProp("value", "Exam tips");
    await fireEvent.press(await screen.findByRole("radio", { name: "Exam" }));
    await fireEvent.press(button("Post"));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(expect.objectContaining({ communityId: "c-study", title: "Exam tips", flairId: "f1" }))
    );
  });

  it("never replaces the community you picked", async () => {
    await openWith([ART]);
    await fireEvent.changeText(screen.getByLabelText("Post title"), "Exam tips");
    await fireEvent.press(button("Post"));
    await fireEvent.press(button("Choose community"));
    await fireEvent.press(screen.getByText("c/art"));
    expect(screen.queryByText("Pick a community to post in.")).toBeNull();

    await arrive([STUDY, ART]);
    await waitFor(() => expect(client.getQueryData(myCommunitiesKey)).toHaveLength(2));
    expect(button("Community: c/art. Change")).toBeOnTheScreen();
    await fireEvent.press(button("Post"));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ communityId: "c-art" })));
  });

  it("waits for your first community instead of asking you to join one", async () => {
    await openWith([]);
    expect(screen.getByLabelText("Loading the composer")).toBeOnTheScreen();
    expect(screen.queryByText("Join a community first")).toBeNull();
    await arrive([STUDY]);
    expect(await screen.findByText("c/study")).toBeOnTheScreen();
  });

  it("asks you to join one when the new list is empty too", async () => {
    await openWith([]);
    await arrive([]);
    expect(await screen.findByText("Join a community first")).toBeOnTheScreen();
  });

  it("waits while joining is still being saved", async () => {
    // Loaded a moment ago, so opening the composer doesn't load it again.
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, staleTime: 30_000 } });
    let join!: (state: { isMember: boolean; memberCount: number }) => void;
    setMembership.mockImplementation(() => new Promise((resolve) => (join = resolve)));
    const { result } = await renderHook(() => useMembership("study", { isMember: false, memberCount: 1 }), {
      wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders>,
    });
    await act(async () => result.current.setMember(true));
    await openWith([]);
    expect(communities).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Loading the composer")).toBeOnTheScreen();

    await act(async () => join({ isMember: true, memberCount: 2 }));
    await waitFor(() => expect(communities).toHaveBeenCalled());
    expect(screen.getByLabelText("Loading the composer")).toBeOnTheScreen();
    await arrive([STUDY]);
    expect(await screen.findByText("c/study")).toBeOnTheScreen();
  });
});

describe("compose prompt", () => {
  const renderPrompt = (community?: string) => render(<TestProviders client={client}>{<ComposePrompt community={community} />}</TestProviders>);

  it("opens the composer, with the community when on its page", async () => {
    await renderPrompt("study");
    await fireEvent.press(button("Write a post in c/study"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/compose", params: { community: "study" } });
  });

  it("is hidden from guests", async () => {
    mockSession.status = "signed-out";
    await renderPrompt();
    expect(screen.queryByText("What's on your mind?")).toBeNull();
  });
});

describe("create post action", () => {
  const press = async () => {
    const { result } = await renderHook(useCreatePost, { wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders> });
    await act(async () => void result.current());
  };

  it("opens the composer, with the community when on its page", async () => {
    mockPath.current = "/";
    await press();
    expect(router.push).toHaveBeenLastCalledWith("/compose");
    mockPath.current = "/communities/study";
    await press();
    expect(router.push).toHaveBeenLastCalledWith({ pathname: "/compose", params: { community: "study" } });
  });

  it("sends guests to log in", async () => {
    mockSession.status = "signed-out";
    await press();
    expect(router.push).toHaveBeenCalledWith("/login");
  });
});
