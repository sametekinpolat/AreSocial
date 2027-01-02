import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import type { CommunityResponse, ModerationCommentsResponse, ModerationListedPost, ModerationPanelResponse, ModerationPostsResponse, ModerationReport, ModerationReportsResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { resolveBlockedReason } from "@aresocial/shared/reports/permissions";
import { router } from "expo-router";
import ModerationScreen from "@/app/(app)/moderation/[name]";
import { PostOptions } from "@/components/post/post-options";
import { api } from "@/lib/api";
import { makePost } from "./fixtures";
import { closing } from "./mocks/modal";
import { TestProviders, testQueryClient } from "./providers";

/** Community moderation in the app (#270): the mod tools screen and moderator rows in post menus. */

const mockParams: Record<string, string | undefined> = { name: "cs_students" };
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    communities: {
      get: jest.fn(),
      settings: { flairs: jest.fn() },
      moderation: {
        panel: jest.fn(),
        reports: jest.fn(),
        dismissReport: jest.fn(),
        resolveReport: jest.fn(),
        removePost: jest.fn(),
        removeComment: jest.fn(),
        posts: jest.fn(),
        comments: jest.fn(),
        removedPosts: jest.fn(),
        removedComments: jest.fn(),
        restorePost: jest.fn(),
        restoreComment: jest.fn(),
        setPinned: jest.fn(),
        setPostFlair: jest.fn(),
        hiddenPhotos: jest.fn(),
        restrict: jest.fn(),
        lift: jest.fn(),
      },
    },
    reports: { options: jest.fn(), create: jest.fn() },
    me: { blocks: { list: jest.fn(), set: jest.fn() } },
    posts: { delete: jest.fn() },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const mod = jest.mocked(api.communities.moderation);

const ALL = {
  isGlobalModerator: false,
  isCommunityOwner: true,
  isCommunityModerator: true,
  canManagePosts: true,
  canRestrictUsers: true,
  canManageSettings: true,
  canGovernCommunity: true,
};

function makePanel(overrides: Partial<ModerationPanelResponse> = {}): ModerationPanelResponse {
  return {
    community: { id: "c1", name: "cs_students", ownerId: "u-me", isClosed: false },
    permissions: ALL,
    pendingReports: 1,
    reports: [
      {
        id: "r1",
        status: "PENDING",
        category: "HARASSMENT",
        categoryDetail: "ME",
        platformStatus: null,
        aboutModerator: false,
        aboutYou: false,
        customReason: "Keeps insulting me",
        createdAt: "2026-12-16T10:00:00Z",
        reporter: { id: "u-ali", username: "ali" },
        reportedUser: { id: "u-maya", username: "maya" },
        post: null,
        comment: { id: "cm1", body: "You are all idiots", isDeleted: false, post: { id: "p1", title: "Exam tips" } },
        rule: null,
      },
    ],
    posts: [],
    comments: [],
    restrictions: [
      {
        id: "x1",
        type: "MUTE",
        reason: "Spam",
        expiresAt: "2026-12-20T09:00:00Z",
        createdAt: "2026-12-16T09:00:00Z",
        user: { id: "u-bo", username: "bo" },
        moderator: { id: "u-me", username: "me" },
      },
    ],
    modLog: [
      {
        id: "l1",
        action: "REMOVE_POST",
        details: { reason: "Off topic" },
        createdAt: "2026-12-16T08:00:00Z",
        moderator: { id: "u-me", username: "me" },
        targetUser: null,
        targetPost: { title: "Selling notes" },
        targetComment: null,
      },
    ],
    ...overrides,
  };
}

const makeRow = (overrides: Partial<ModerationListedPost> = {}): ModerationListedPost => ({
  id: "p1",
  title: "Exam tips",
  status: "PUBLISHED",
  isPinned: false,
  isDeleted: false,
  createdAt: "2026-12-16T09:00:00Z",
  user: { id: "u-maya", username: "maya" },
  mediaCount: 0,
  linkUrl: null,
  linkPreviewHiddenByMod: false,
  previewHasImage: false,
  flair: null,
  ...overrides,
});
const makePosts = (items: ModerationListedPost[], overrides: Partial<ModerationPostsResponse> = {}): ModerationPostsResponse => ({ items, nextCursor: null, pinned: 0, ...overrides });
const makeComments = (...items: Partial<ModerationCommentsResponse["items"][number]>[]): ModerationCommentsResponse => ({
  items: items.map((c) => ({
    id: "cm2",
    body: "A comment",
    isDeleted: false,
    createdAt: "2026-12-16T09:00:00Z",
    user: { id: "u-maya", username: "maya" },
    post: { id: "p1", title: "Exam tips" },
    ...c,
  })),
  nextCursor: null,
});

/** A page of reports; by default the panel's own. */
const makePage = (items: ModerationReport[], overrides: Partial<ModerationReportsResponse> = {}): ModerationReportsResponse => ({
  items,
  nextCursor: null,
  counts: { PENDING: items.length, RESOLVED: 0, DISMISSED: 0, aboutYou: 0 },
  ...overrides,
});

function community(viewer: Partial<CommunityResponse["viewer"]>): CommunityResponse {
  return {
    community: { id: "c1", name: "cs_students", description: null, isNsfw: false, ownerId: "u-owner", memberCount: 3, rules: [], createdAt: "2026-01-01T00:00:00Z", isClosed: false, flairs: [], flairRequired: false },
    moderators: [],
    events: [],
    viewer: { isMember: true, canManageSettings: false, canManagePosts: false, canRestrictUsers: false, hasModerationAccess: false, isGlobalModerator: false, ...viewer },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockSession.status = "signed-in";
  mod.panel.mockResolvedValue(makePanel());
  mod.reports.mockImplementation(async (_name, { status }) => makePage(status === "PENDING" ? makePanel().reports : []));
  mod.posts.mockResolvedValue(makePosts([makeRow()]));
  mod.comments.mockResolvedValue(makeComments());
  jest.mocked(api.communities.settings.flairs).mockResolvedValue({ flairs: [], required: false });
  for (const fn of [mod.dismissReport, mod.resolveReport, mod.removePost, mod.removeComment, mod.restorePost, mod.restoreComment, mod.setPinned, mod.setPostFlair, mod.restrict, mod.lift]) {
    (fn as jest.Mock).mockResolvedValue({ message: "Done." });
  }
});

describe("mod tools screen", () => {
  it("opens the comment a report is about, and one from the Comments tab (#419)", async () => {
    const { post, ...comment } = makePanel().reports[0].comment!;
    mod.comments.mockResolvedValue(makeComments({ ...comment, id: "cm2", post }));
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("link", { name: "On “Exam tips”" }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: "/posts/[id]", params: { id: "p1", comment: "cm1" } });
    await fireEvent.press(screen.getByRole("tab", { name: /Comments/ }));
    await fireEvent.press(await screen.findByRole("link", { name: "On “Exam tips”" }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: "/posts/[id]", params: { id: "p1", comment: "cm2" } });
  });

  it("lists pending reports with what they're about and who reported them", async () => {
    await wrap(<ModerationScreen />);
    expect(await screen.findByText("You are all idiots")).toBeOnTheScreen();
    expect(screen.getByText("Harassment or bullying")).toBeOnTheScreen();
    expect(screen.getByText("Keeps insulting me")).toBeOnTheScreen();
    expect(screen.getByText(/reported by u\/ali/)).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Reports · 1" })).toBeOnTheScreen();
  });

  it("dismisses a report", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(mod.dismissReport).toHaveBeenCalledWith("cs_students", "r1"));
    expect(await screen.findByText("Done.")).toBeOnTheScreen();
  });

  it("resolves a report with a 7-day mute and a reason", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    expect(screen.getByText("Resolving removes the reported comment.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: /Mute 7 days/ }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "  Rude  ");
    await fireEvent.press(button("Confirm"));
    await waitFor(() => expect(mod.resolveReport).toHaveBeenCalledWith("cs_students", "r1", "mute_7d", "Rude"));
  });

  it("shows in the sheet why a report couldn't be resolved, until the next try (#491)", async () => {
    mod.resolveReport.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Rude");
    await fireEvent.press(button("Confirm"));
    expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByLabelText("Reason")).toHaveProp("value", "Rude");
    let finish!: (v: { message: string }) => void;
    mod.resolveReport.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await fireEvent.press(button("Confirm"));
    expect(screen.queryByText("No connection.", { includeHiddenElements: true })).toBeNull();
    await act(async () => finish({ message: "Done." }));
    expect(await screen.findByText("Done.")).toBeOnTheScreen();
  });

  it("keeps the error on screen when someone else was first and the sheet closes by itself (#491)", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    mod.resolveReport.mockRejectedValueOnce(new ApiRequestError("CONFLICT", "Already handled.", 409));
    mod.reports.mockResolvedValue(makePage([]));
    await fireEvent.press(button("Confirm"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull());
    expect(screen.getAllByText("Already handled.", { includeHiddenElements: true })).toHaveLength(1);
  });

  it("shows in the sheet why a mute and a restore failed (#491)", async () => {
    mod.restrict.mockRejectedValueOnce(new ApiRequestError("NOT_FOUND", "No such user.", 404));
    mod.restorePost.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    mod.removedPosts.mockResolvedValue({
      items: [
        {
          id: "p8", title: "Exam guide", body: null, linkUrl: null, createdAt: "2026-12-16T09:00:00Z", user: { id: "u-maya", username: "maya" }, mediaCount: 0,
          removal: { at: "2026-12-17T09:00:00Z", by: { id: "u-me", username: "me" }, byTeam: false, blocked: null },
        },
      ],
      nextCursor: null,
    });
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Bans & mutes" }));
    await fireEvent.press(button("Mute or ban someone"));
    await fireEvent.changeText(screen.getByLabelText("Username"), "nobdy");
    await fireEvent.press(button("Mute"));
    expect(await screen.findAllByText("No such user.", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByLabelText("Username")).toHaveProp("value", "nobdy");
    await fireEvent.press(button("Cancel"));
    expect(screen.queryByText("No such user.", { includeHiddenElements: true })).toBeNull();

    await fireEvent.press(screen.getByRole("tab", { name: "Posts" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Removed" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Restore" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Mistake");
    await fireEvent.press(button("Restore post"));
    expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByLabelText("Reason")).toHaveProp("value", "Mistake");
  });

  it.each(["post", "comment"] as const)("marks a reported %s that is already gone, and doesn't offer to remove it (#456)", async (kind) => {
    const [report] = makePanel().reports;
    const gone =
      kind === "comment"
        ? { ...report, comment: { ...report.comment!, isDeleted: true } }
        : { ...report, comment: null, post: { id: "p1", title: "Exam tips", isDeleted: true } };
    mod.reports.mockResolvedValue(makePage([gone]));
    await wrap(<ModerationScreen />);
    expect(await screen.findByText("Removed")).toBeOnTheScreen();
    await fireEvent.press(button("Resolve"));
    expect(screen.queryByText(/Resolving removes/)).toBeNull();
    expect(screen.getByText("Mark as handled")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Reason")).toBeNull();
    await fireEvent.press(button("Confirm"));
    await waitFor(() => expect(mod.resolveReport).toHaveBeenCalledWith("cs_students", "r1", "none", undefined));
  });

  it("shows no Removed chip while the reported content is still up", async () => {
    await wrap(<ModerationScreen />);
    await screen.findByText("You are all idiots");
    expect(screen.queryByText("Removed")).toBeNull();
  });

  it("lists removed posts with their text, restores one with a reason, and says why another can't be (#454)", async () => {
    const removed = {
      body: "The whole guide",
      linkUrl: null,
      createdAt: "2026-12-16T09:00:00Z",
      user: { id: "u-maya", username: "maya" },
      mediaCount: 0,
      removal: { at: "2026-12-17T09:00:00Z", by: { id: "u-me", username: "me" }, byTeam: false, blocked: null },
    };
    mod.removedPosts.mockResolvedValue({
      items: [
        { ...removed, id: "p8", title: "Exam guide" },
        { ...removed, id: "p9", title: "Old one", body: null, removal: { ...removed.removal, byTeam: true, blocked: "Only the team can." } },
      ],
      nextCursor: null,
    });
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Removed" }));
    expect(await screen.findByText("The whole guide")).toBeOnTheScreen();
    expect(screen.getByText("Only the team can.")).toBeOnTheScreen();
    await fireEvent.press(button("Restore"));
    expect(screen.getByText(/A ban or mute given with the removal stays/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Reason"), " Mistake ");
    await fireEvent.press(button("Restore post"));
    await waitFor(() => expect(mod.restorePost).toHaveBeenCalledWith("cs_students", "p8", "Mistake"));
  });

  describe("every post and comment of the community (#463)", () => {
    it("loads the next page of posts, and keeps it after an action", async () => {
      let removed = false;
      mod.posts.mockImplementation(async (_name, { cursor }) =>
        cursor
          ? makePosts([makeRow({ id: "p2", title: "Old post", isDeleted: removed })], { pinned: 2 })
          : makePosts([makeRow()], { nextCursor: "next", pinned: 2 })
      );
      (mod.removePost as jest.Mock).mockImplementation(async () => {
        removed = true;
        return { message: "Done." };
      });
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
      expect(await screen.findByText("Exam tips")).toBeOnTheScreen();
      expect(screen.getByText("Pinned 2")).toBeOnTheScreen();
      await fireEvent.press(button("Load more"));
      expect(await screen.findByText("Old post")).toBeOnTheScreen();
      expect(mod.posts).toHaveBeenLastCalledWith("cs_students", { filter: "all", cursor: "next" });
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

      await fireEvent.press(screen.getAllByRole("button", { name: "Remove" })[1]!);
      await fireEvent.press(button("Remove post"));
      await waitFor(() => expect(mod.removePost).toHaveBeenCalledWith("cs_students", "p2", undefined));
      await waitFor(() => expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1));
      expect(screen.getByText("Exam tips")).toBeOnTheScreen();
      expect(screen.getByText("Old post")).toBeOnTheScreen();
    });

    it("asks the server for the pinned posts, and unpins one there", async () => {
      mod.posts.mockImplementation(async (_name, { filter }) =>
        filter === "pinned" ? makePosts([makeRow({ id: "p9", title: "Rules", isPinned: true })], { pinned: 1 }) : makePosts([makeRow()], { pinned: 1 })
      );
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
      await fireEvent.press(await screen.findByRole("tab", { name: "Pinned 1" }));
      expect(await screen.findByText("Rules")).toBeOnTheScreen();
      expect(screen.queryByText("Exam tips")).toBeNull();
      await fireEvent.press(button("Unpin"));
      await waitFor(() => expect(mod.setPinned).toHaveBeenCalledWith("cs_students", "p9", false));
    });

    it("loads the next page of comments", async () => {
      mod.comments.mockImplementation(async (_name, cursor) =>
        cursor ? makeComments({ id: "c2", body: "Older one" }) : { ...makeComments({ id: "c1", body: "Newer one" }), nextCursor: "next" }
      );
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: "Comments" }));
      expect(await screen.findByText("Newer one")).toBeOnTheScreen();
      await fireEvent.press(button("Load more"));
      expect(await screen.findByText("Older one")).toBeOnTheScreen();
      expect(screen.getByText("Newer one")).toBeOnTheScreen();
      expect(mod.comments).toHaveBeenLastCalledWith("cs_students", "next");
    });

    it("offers to try again when the posts don't load", async () => {
      mod.posts.mockRejectedValue(new ApiRequestError("FORBIDDEN", "Not allowed.", 403));
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
      expect(await screen.findByText("Not allowed.")).toBeOnTheScreen();
      mod.posts.mockResolvedValue(makePosts([makeRow()]));
      await fireEvent.press(button("Try again"));
      expect(await screen.findByText("Exam tips")).toBeOnTheScreen();
    });

    it("closes the sheet of a post that someone else removed first", async () => {
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
      await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
      mod.posts.mockResolvedValue(makePosts([makeRow({ isDeleted: true })]));
      (mod.removePost as jest.Mock).mockRejectedValue(new ApiRequestError("CONFLICT", "Post has already been removed.", 409));
      await fireEvent.press(button("Remove post"));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Remove post" })).toBeNull());
      expect(screen.getByText("Exam tips")).toBeOnTheScreen();
    });

    it.each(["post", "comment"] as const)("doesn't open the sheet again when that %s is restored", async (what) => {
      let isDeleted = false;
      mod.posts.mockImplementation(async () => makePosts([makeRow({ isDeleted })]));
      mod.comments.mockImplementation(async () => makeComments({ isDeleted }));
      const conflict = async () => {
        isDeleted = true;
        throw new ApiRequestError("CONFLICT", "Already removed.", 409);
      };
      (mod.removePost as jest.Mock).mockImplementation(conflict);
      (mod.removeComment as jest.Mock).mockImplementation(conflict);
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("tab", { name: what === "post" ? "Posts" : "Comments" }));
      await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
      await fireEvent.press(button(`Remove ${what}`));
      await waitFor(() => expect(screen.queryByRole("button", { name: `Remove ${what}` })).toBeNull());

      isDeleted = false;
      await act(() => client.invalidateQueries());
      expect(await screen.findByRole("button", { name: "Remove" })).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: `Remove ${what}` })).toBeNull();
    });

    describe("while the list is read again after an action", () => {
      let isPinned: boolean;
      /** Answers the read that follows the action. */
      let answer: (how: "send" | "lose") => void;
      beforeEach(async () => {
        isPinned = false;
        (mod.setPinned as jest.Mock).mockImplementation(async () => {
          isPinned = true;
          const held = new Promise<"send" | "lose">((resolve) => (answer = resolve));
          mod.posts.mockImplementationOnce(async () => {
            if ((await held) === "lose") throw new ApiRequestError("NETWORK", "offline", 0);
            return makePosts([makeRow({ isPinned })], { nextCursor: "next" });
          });
          return { message: "Done." };
        });
        mod.posts.mockImplementation(async (_name, { cursor }) =>
          cursor ? makePosts([makeRow({ id: "p2", title: "Old post" })]) : makePosts([makeRow({ isPinned })], { nextCursor: "next" })
        );
        await wrap(<ModerationScreen />);
        await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
        const before = mod.posts.mock.calls.length;
        await fireEvent.press(await screen.findByRole("button", { name: "Pin" }));
        await waitFor(() => expect(mod.posts.mock.calls.length).toBeGreaterThan(before));
      });

      it("Load more doesn't bring back the old rows", async () => {
        await fireEvent.press(button("Load more"));
        await act(async () => answer("send"));
        expect(await screen.findByRole("button", { name: "Unpin" })).toBeOnTheScreen();
        await fireEvent.press(button("Load more"));
        expect(await screen.findByText("Old post")).toBeOnTheScreen();
        expect(button("Unpin")).toBeOnTheScreen();
      });

      it("a failed one offers to try again, not to load more", async () => {
        await act(async () => answer("lose"));
        const again = await screen.findByRole("button", { name: "Try again" });
        expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
        await fireEvent.press(again);
        expect(await screen.findByRole("button", { name: "Unpin" })).toBeOnTheScreen();
        expect(button("Load more")).toBeOnTheScreen();
      });
    });
  });

  it("takes a reason when resolving only removes the content (#537)", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Off topic");
    await fireEvent.press(button("Confirm"));
    await waitFor(() => expect(mod.resolveReport).toHaveBeenCalledWith("cs_students", "r1", "none", "Off topic"));
  });

  it("offers only 'No action' to moderators who can't mute or ban", async () => {
    mod.panel.mockResolvedValue(makePanel({ permissions: { ...ALL, isCommunityOwner: false, canRestrictUsers: false } }));
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    expect(screen.getByRole("radio", { name: /No action/ })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: /Ban/ })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Bans & mutes" })).toBeNull();
  });

  describe("a queue with several pages (#410)", () => {
    const [base] = makePanel().reports;
    const report = (id: string, overrides: Partial<ModerationReport> = {}): ModerationReport => ({ ...base!, id, customReason: `Note ${id}`, ...overrides });
    const counts = { PENDING: 31, RESOLVED: 240, DISMISSED: 7, aboutYou: 2 };

    it("shows the server's counts and loads the next page", async () => {
      mod.reports.mockImplementation(async (_name, { cursor }) =>
        cursor ? makePage([report("b")], { counts }) : makePage([report("a")], { counts, nextCursor: "next" })
      );
      await wrap(<ModerationScreen />);
      expect(await screen.findByText("Note a")).toBeOnTheScreen();
      for (const label of ["Pending 31", "Resolved 240", "Dismissed 7", "2 about you, handled by others"]) {
        expect(screen.getByText(label)).toBeOnTheScreen();
      }
      await fireEvent.press(button("Load more"));
      expect(await screen.findByText("Note b")).toBeOnTheScreen();
      expect(screen.getByText("Note a")).toBeOnTheScreen();
      expect(mod.reports).toHaveBeenLastCalledWith("cs_students", { status: "PENDING", cursor: "next" });
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    });

    it("drops a report decided on the second page, and keeps the first page", async () => {
      let decided = false;
      mod.reports.mockImplementation(async (_name, { cursor }) => {
        const current = decided ? { ...counts, PENDING: 30 } : counts;
        if (!cursor) return makePage([report("a")], { counts: current, nextCursor: "next" });
        return makePage(decided ? [report("c")] : [report("b"), report("c")], { counts: current });
      });
      (mod.dismissReport as jest.Mock).mockImplementation(async () => {
        decided = true;
        return { message: "Done." };
      });
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("button", { name: "Load more" }));
      expect(await screen.findByText("Note b")).toBeOnTheScreen();
      await fireEvent.press(screen.getAllByRole("button", { name: "Dismiss" })[1]!);
      await waitFor(() => expect(mod.dismissReport).toHaveBeenCalledWith("cs_students", "b"));
      expect(await screen.findByText("Pending 30")).toBeOnTheScreen();
      expect(screen.queryByText("Note b")).toBeNull();
      expect(screen.getByText("Note a")).toBeOnTheScreen();
      expect(screen.getByText("Note c")).toBeOnTheScreen();
    });

    it("loads a status when its filter is chosen", async () => {
      mod.reports.mockImplementation(async (_name, { status }) =>
        status === "RESOLVED" ? makePage([report("done", { status })], { counts }) : makePage([], { counts: { ...counts, PENDING: 0, aboutYou: 0 } })
      );
      await wrap(<ModerationScreen />);
      expect(await screen.findByText("All caught up")).toBeOnTheScreen();
      await fireEvent.press(screen.getByText("Resolved 240"));
      expect(await screen.findByText("Note done")).toBeOnTheScreen();
      expect(screen.queryByText("All caught up")).toBeNull();
      expect(screen.queryByText(/handled by others/)).toBeNull();
    });

    it("drops a report that someone else handled first, and closes its sheet", async () => {
      mod.resolveReport.mockRejectedValue(new ApiRequestError("CONFLICT", "This report has already been reviewed.", 409));
      await wrap(<ModerationScreen />);
      await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
      mod.reports.mockResolvedValue(makePage([]));
      await fireEvent.press(button("Confirm"));
      expect(await screen.findByText("This report has already been reviewed.")).toBeOnTheScreen();
      expect(await screen.findByText("All caught up")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    });

    it("offers to try again when the reports don't load", async () => {
      mod.reports.mockRejectedValue(new ApiRequestError("INTERNAL", "Something went wrong.", 500));
      await wrap(<ModerationScreen />);
      const retry = await screen.findByRole("button", { name: "Try again" });
      expect(screen.queryByText("All caught up")).toBeNull();
      mod.reports.mockResolvedValue(makePage([report("a")]));
      await fireEvent.press(retry);
      expect(await screen.findByText("Note a")).toBeOnTheScreen();
    });
  });

  describe("without 'manage posts' (#407)", () => {
    const permissions = { ...ALL, isCommunityOwner: false, canGovernCommunity: false, canManagePosts: false };
    const [commentReport] = makePanel().reports;

    it.each([
      ["comment", commentReport],
      ["post", { ...commentReport, comment: null, post: { id: "p1", title: "Exam tips", isDeleted: false } }],
    ])("can't resolve a %s report, says why and can still dismiss", async (kind, report) => {
      mod.panel.mockResolvedValue(makePanel({ permissions }));
      mod.reports.mockResolvedValue(makePage([report]));
      await wrap(<ModerationScreen />);
      expect(await screen.findByRole("button", { name: "Resolve" })).toBeDisabled();
      expect(screen.getByText(resolveBlockedReason(kind as "post" | "comment", false)!)).toBeOnTheScreen();
      await fireEvent.press(button("Dismiss"));
      await waitFor(() => expect(mod.dismissReport).toHaveBeenCalledWith("cs_students", "r1"));
    });

    it("can resolve a report about a person", async () => {
      mod.panel.mockResolvedValue(makePanel({ permissions }));
      mod.reports.mockResolvedValue(makePage([{ ...commentReport, comment: null }]));
      await wrap(<ModerationScreen />);
      expect(await screen.findByRole("button", { name: "Resolve" })).toBeEnabled();
      expect(screen.queryByText(/don't have permission/)).toBeNull();
    });
  });

  it("removes and pins posts from the Posts tab", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Pin" }));
    await waitFor(() => expect(mod.setPinned).toHaveBeenCalledWith("cs_students", "p1", true));

    await fireEvent.press(button("Remove"));
    expect(screen.queryByText("Its event is taken down too.")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Spam");
    await fireEvent.press(button("Remove post"));
    await waitFor(() => expect(mod.removePost).toHaveBeenCalledWith("cs_students", "p1", "Spam"));
  });

  it("says that an announcement's event goes too, only for announcements (#411)", async () => {
    const [report] = makePanel().reports;
    mod.posts.mockResolvedValue(makePosts([makeRow({ isEvent: true })]));
    mod.reports.mockResolvedValue(makePage([{ ...report, comment: null, post: { id: "p1", title: "Exam tips", isDeleted: false, isEvent: true } }]));
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Resolve" }));
    expect(screen.getByText("Resolving removes the reported post. Its event is taken down too.")).toBeOnTheScreen();
    await fireEvent.press(button("Cancel"));

    await fireEvent.press(screen.getByRole("tab", { name: "Posts" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
    expect(screen.getByText("Its event is taken down too.")).toBeOnTheScreen();
  });

  it("changes a post's flair from the Posts tab (#320)", async () => {
    jest.mocked(api.communities.settings.flairs).mockResolvedValue({ flairs: [{ id: "f1", name: "Exam", colorHex: "#FF4A47" }], required: false });
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Posts" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Flair" }));
    expect(screen.getByRole("radio", { name: "None" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Exam" }));
    await waitFor(() => expect(mod.setPostFlair).toHaveBeenCalledWith("cs_students", "p1", "f1"));
  });

  it("mutes someone for a week and lifts a mute", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Bans & mutes" }));
    expect(screen.getByText("u/bo")).toBeOnTheScreen();
    await fireEvent.press(button("Unmute"));
    await waitFor(() => expect(mod.lift).toHaveBeenCalledWith("cs_students", "x1"));

    await fireEvent.press(button("Mute or ban someone"));
    await fireEvent.changeText(screen.getByLabelText("Username"), " ada ");
    await fireEvent.press(screen.getByRole("radio", { name: "1 week" }));
    await fireEvent.press(button("Mute"));
    await waitFor(() => expect(mod.restrict).toHaveBeenCalledWith("cs_students", { username: "ada", type: "MUTE", reason: undefined, days: 7 }));
  });

  it("drops a mute that someone else lifted first (#474)", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Bans & mutes" }));
    expect(screen.getByText("u/bo")).toBeOnTheScreen();
    mod.panel.mockResolvedValue({ ...(await mod.panel("cs_students")), restrictions: [] });
    mod.lift.mockRejectedValue(new ApiRequestError("NOT_FOUND", "This restriction was already lifted.", 404));
    await fireEvent.press(button("Unmute"));
    expect(await screen.findByText("Nobody is muted or banned")).toBeOnTheScreen();
    expect(screen.queryByText("u/bo")).toBeNull();
  });

  it("says what a ban does, and refreshes more than the queue after one (#401)", async () => {
    await wrap(<ModerationScreen />);
    const invalidate = jest.spyOn(client, "invalidateQueries");
    await fireEvent.press(await screen.findByRole("tab", { name: "Bans & mutes" }));
    await fireEvent.press(button("Mute or ban someone"));
    expect(screen.getByText("Removed from the community. Can't join, post or comment.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Username"), "ada");
    expect(screen.getByText("Reason (optional, shown to the user)")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: /^Ban/ }));
    // A ban needs a reason (#537).
    expect(screen.getByText("Reason (shown to the user)")).toBeOnTheScreen();
    expect(button("Ban")).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Threats");
    await fireEvent.press(button("Ban"));
    await waitFor(() => expect(mod.restrict).toHaveBeenCalledWith("cs_students", expect.objectContaining({ username: "ada", type: "BAN", reason: "Threats" })));
    // No key: every list and count, not only the panel.
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith());
  });

  it("shows the mod log with reasons", async () => {
    await wrap(<ModerationScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Mod log" }));
    expect(screen.getByText("Selling notes")).toBeOnTheScreen();
    expect(screen.getByText("“Off topic”")).toBeOnTheScreen();
  });

  it("says when AreSocial closed the community, there and in the log (#408)", async () => {
    const base = makePanel();
    const close = { ...base.modLog[0]!, action: "CLOSE_COMMUNITY", targetPost: null };
    mod.panel.mockResolvedValue({
      ...base,
      community: { ...base.community, isClosed: true, closedByPlatform: true },
      modLog: [
        { ...close, id: "l2", details: { reason: "Harassment", byPlatform: true } },
        { ...close, id: "l3", details: { reason: "account_deletion" } },
      ],
    });
    await wrap(<ModerationScreen />);
    expect(await screen.findByText("Closed by AreSocial")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Mod log" }));
    expect(screen.getByText(/closed the community for AreSocial/)).toBeOnTheScreen();
    expect(screen.getByText("Account being deleted")).toBeOnTheScreen();
    expect(screen.queryByText(/account_deletion/)).toBeNull();
  });

  it("explains when you don't moderate the community", async () => {
    mod.panel.mockRejectedValue(new ApiRequestError("FORBIDDEN", "You don't moderate this community.", 403));
    await wrap(<ModerationScreen />);
    expect(await screen.findByText("You don't moderate this community")).toBeOnTheScreen();
  });
});

describe("moderator rows in post options", () => {
  const post = makePost({ id: "p1", authorId: "u-maya", authorHandle: "maya", authorUsername: "maya", communityName: "cs_students" });

  it("offer pin, remove, mute and ban to a full moderator", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, canRestrictUsers: true, hasModerationAccess: true }));
    await wrap(<PostOptions post={post} />);
    await fireEvent.press(button("Post options"));
    expect(await screen.findByRole("button", { name: "Pin post" })).toBeOnTheScreen();
    expect(button("Remove post as moderator")).toBeOnTheScreen();
    expect(button("Mute u/maya")).toBeOnTheScreen();

    await fireEvent.press(button("Ban u/maya"));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Threats");
    await fireEvent.press(button("Ban"));
    await waitFor(() => expect(mod.restrict).toHaveBeenCalledWith("cs_students", { username: "maya", type: "BAN", reason: "Threats", days: undefined }));
  });

  it("offer only what the moderator may do, and nothing to members", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, hasModerationAccess: true }));
    const view = await wrap(<PostOptions post={post} />);
    await fireEvent.press(button("Post options"));
    expect(await screen.findByRole("button", { name: "Remove post as moderator" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Mute u/maya" })).toBeNull();
    await view.unmount();

    client = testQueryClient();
    jest.mocked(api.communities.get).mockResolvedValue(community({}));
    await wrap(<PostOptions post={post} />);
    await fireEvent.press(button("Post options"));
    await waitFor(() => expect(api.communities.get).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "Report post" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove post as moderator" })).toBeNull();
  });

  it("open Remove, Mute and Ban once the menu has closed, also after Cancel (#491)", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, canRestrictUsers: true, hasModerationAccess: true }));
    closing.hold();
    await wrap(<PostOptions post={post} />);
    for (const row of ["Remove post as moderator", "Remove post as moderator", "Mute u/maya", "Ban u/maya"]) {
      await fireEvent.press(button("Post options"));
      await fireEvent.press(await screen.findByRole("button", { name: row }));
      expect(screen.queryByLabelText("Reason")).toBeNull();
      await act(async () => closing.finish());
      expect(screen.getByLabelText("Reason")).toBeOnTheScreen();
      await fireEvent.press(button("Cancel"));
      await act(async () => closing.finish());
      expect(screen.queryByLabelText("Reason")).toBeNull();
    }
    closing.release();
  });

  it("show in the sheet why a removal or ban failed, and keep the reason (#491)", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, canRestrictUsers: true, hasModerationAccess: true }));
    await wrap(<PostOptions post={post} />);
    for (const [row, confirm, call] of [
      ["Remove post as moderator", "Remove post", mod.removePost],
      ["Ban u/maya", "Ban", mod.restrict],
    ] as const) {
      (call as jest.Mock).mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
      await fireEvent.press(button("Post options"));
      await fireEvent.press(await screen.findByRole("button", { name: row }));
      await fireEvent.changeText(screen.getByLabelText("Reason"), "Threats");
      await fireEvent.press(button(confirm));
      // Once: not in a toast as well.
      expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
      expect(screen.getByLabelText("Reason")).toHaveProp("value", "Threats");

      // Gone when the sheet is opened again.
      await fireEvent.press(button("Cancel"));
      expect(screen.queryByText("No connection.", { includeHiddenElements: true })).toBeNull();
      await fireEvent.press(button("Post options"));
      await fireEvent.press(await screen.findByRole("button", { name: row }));
      expect(screen.queryByText("No connection.", { includeHiddenElements: true })).toBeNull();
      await fireEvent.press(button("Cancel"));
    }
  });

  it("say in a toast what failed after the sheet was closed (#491)", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, hasModerationAccess: true }));
    let fail!: (e: Error) => void;
    (mod.removePost as jest.Mock).mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    await wrap(<PostOptions post={post} />);
    const open = async () => {
      await fireEvent.press(button("Post options"));
      await fireEvent.press(await screen.findByRole("button", { name: "Remove post as moderator" }));
    };
    await open();
    await fireEvent.press(button("Remove post"));
    await fireEvent.press(screen.getByLabelText("Close", { includeHiddenElements: true }));
    expect(screen.queryByLabelText("Reason")).toBeNull();
    // Opened again meanwhile: the error isn't this form's.
    await open();
    await act(async () => fail(new ApiRequestError("RATE_LIMITED", "No connection.", 429)));
    expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText("Close", { includeHiddenElements: true }));
    expect(screen.getByText("No connection.")).toBeOnTheScreen();
  });

  it("close when a list reuses the card, so they never act on another post (#361)", async () => {
    const next = makePost({ id: "p2", authorId: "u-bo", authorHandle: "bo", authorUsername: "bo", communityName: "cs_students" });
    const options = (p: typeof post) => (
      <TestProviders client={client}>
        <PostOptions post={p} />
      </TestProviders>
    );
    jest.mocked(api.communities.get).mockResolvedValue(community({ canManagePosts: true, canRestrictUsers: true, hasModerationAccess: true }));
    const view = await render(options(post));

    for (const row of ["Remove post as moderator", "Ban u/maya"]) {
      await fireEvent.press(button("Post options"));
      await fireEvent.press(await screen.findByRole("button", { name: row }));
      expect(screen.getByLabelText("Reason")).toBeOnTheScreen();
      await view.rerender(options(next));
      expect(screen.queryByLabelText("Reason")).toBeNull();
      // Nor does it open again when the card gets the first post back.
      await view.rerender(options(post));
      expect(screen.queryByLabelText("Reason")).toBeNull();
    }

    await fireEvent.press(button("Post options"));
    expect(button("Report post")).toBeOnTheScreen();
    await view.rerender(options(next));
    expect(screen.queryByRole("button", { name: "Report post" })).toBeNull();
  });
});
