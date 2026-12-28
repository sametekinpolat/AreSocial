import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react-native";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { CommunityResponse, Page, UserProfileResponse } from "@aresocial/shared/api";
import type { CommentList } from "@aresocial/shared/comments";
import { ApiRequestError } from "@aresocial/shared/client";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { NOTHING_HIDDEN } from "@aresocial/shared/validations/profile-privacy";
import CommunitiesScreen from "@/app/(app)/(tabs)/communities";
import CommunityScreen from "@/app/(app)/communities/[name]";
import InboxScreen from "@/app/(app)/messages";
import PostScreen from "@/app/(app)/posts/[id]";
import ResetPasswordScreen from "@/app/(app)/reset-password";
import SavedScreen from "@/app/(app)/saved";
import ProfileScreen from "@/app/(app)/u/[username]";
import { PostList } from "@/components/post/post-list";
import { LONG_BREAK_MS, useAppFocus } from "@/hooks/use-app-focus";
import { commentKeys, useAddComment, useDeleteComment, useEditComment } from "@/hooks/use-comments";
import { useCreateCommunity, useMembership } from "@/hooks/use-communities";
import { useDeletePost, useSubmitPost } from "@/hooks/use-composer";
import { useCreateEvent } from "@/hooks/use-events";
import { useHiddenPhotos } from "@/hooks/use-moderation";
import { postKeys, useFeed } from "@/hooks/use-posts";
import { profileKeys, useProfile, useProfilePosts } from "@/hooks/use-profile";
import { useReportOptions } from "@/hooks/use-reports";
import { api } from "@/lib/api";
import { createQueryClient } from "@/lib/query-client";
import { CommentDraftsProvider } from "@/providers/comment-drafts";
import { awayFor, pull, pullControl, resetAppState, setAppState } from "./app-state";
import { makeComment, makePost } from "./fixtures";
import { TestProviders } from "./providers";

/** Coming back to the app, pulling down, and seeing your own actions everywhere (#376). */

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ username: "ada", name: "chess", id: "p1", token: "t1" }),
  useIsFocused: () => true,
  useNavigation: () => ({ getParent: () => undefined }),
  usePreventRemove: jest.fn(),
  Stack: { Screen: () => null },
  Redirect: () => null,
}));
jest.mock("@/components/layout/top-bar", () => ({ TopBar: () => null }));
jest.mock("@/hooks/use-password-strength", () => ({ usePasswordStrength: () => ({ acceptable: true, score: 4 }) }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    feed: jest.fn(),
    auth: { emailLinks: { checkReset: jest.fn() } },
    users: { get: jest.fn(), posts: jest.fn(), comments: jest.fn() },
    posts: { get: jest.fn(), comments: jest.fn(), comment: jest.fn(), create: jest.fn(), delete: jest.fn() },
    comments: { edit: jest.fn(), delete: jest.fn(), replies: jest.fn() },
    communities: {
      list: jest.fn(),
      joined: jest.fn(),
      get: jest.fn(),
      posts: jest.fn(),
      create: jest.fn(),
      createEvent: jest.fn(),
      setMembership: jest.fn(),
      moderation: { panel: jest.fn(), hiddenPhotos: jest.fn() },
    },
    conversations: { list: jest.fn() },
    reports: { options: jest.fn() },
    me: { communities: jest.fn(), saved: { posts: jest.fn(), comments: jest.fn() } },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "u-ada", username: "ada", image: null } }) }));

const mocked = jest.mocked(api, { shallow: false });
const offline = new ApiRequestError("NETWORK", "Can't reach AreSocial.", 0);

const profile: UserProfileResponse = {
  user: { id: "u-ada", username: "ada", name: "Ada", image: null, bannerImageUrl: null, postKarma: 1, commentKarma: 1, createdAt: "2026-03-01T10:00:00.000Z" },
  isOwnProfile: true,
  viewerHasBlocked: false,
  hidden: NOTHING_HIDDEN,
  hiddenFromOthers: NOTHING_HIDDEN,
  stats: { posts: 1, comments: 1, communities: 0 },
  communities: [],
  moderates: [],
  badges: [],
};
const community: CommunityResponse = {
  community: {
    id: "c1",
    name: "chess",
    description: null,
    isNsfw: false,
    isClosed: false,
    ownerId: "u-owner",
    memberCount: 10,
    rules: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    flairs: [],
    flairRequired: false,
  },
  moderators: [],
  events: [],
  viewer: { isMember: true, canManageSettings: false, canManagePosts: false, canRestrictUsers: false, hasModerationAccess: true, isGlobalModerator: false },
};

let client: QueryClient;
function Focus() {
  useAppFocus();
  return null;
}
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <TestProviders client={client}>
    <Focus />
    <CommentDraftsProvider>{children}</CommentDraftsProvider>
  </TestProviders>
);
const show = (ui: React.ReactElement) => render(ui, { wrapper });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const clearCalls = () => jest.clearAllMocks();

/** The feed's pages: `c1`, `c2`… follow each other. */
const feedPage = (cursor?: string): Page<FeedPostData> => {
  const n = Number(cursor?.slice(1) ?? 0);
  return { items: [makePost({ id: `p${n}`, title: `Post ${n}` })], nextCursor: `c${n + 1}` };
};
const loadedPages = () => client.getQueryData<InfiniteData<unknown>>(postKeys.homeFeed("new"))!.pages.length;

beforeEach(() => {
  jest.clearAllMocks();
  resetAppState();
  client = createQueryClient();
  mocked.feed.mockImplementation(async (_sort, cursor) => feedPage(cursor));
  mocked.users.get.mockResolvedValue(profile);
  mocked.users.posts.mockResolvedValue({ items: [makePost({ title: "Engines" })], nextCursor: null });
  mocked.users.comments.mockResolvedValue({ items: [], nextCursor: null });
  mocked.posts.get.mockResolvedValue(makePost({ id: "p1", title: "Engines" }));
  mocked.posts.comments.mockResolvedValue({ items: [makeComment({ id: "a", body: "First words" })], nextCursor: "c1" });
  mocked.communities.list.mockResolvedValue({ communities: [], nextCursor: null });
  mocked.communities.joined.mockResolvedValue({ communities: [], nextCursor: null });
  mocked.communities.get.mockResolvedValue(community);
  mocked.communities.posts.mockResolvedValue({ items: [], nextCursor: null });
  mocked.communities.moderation.panel.mockResolvedValue({ pendingReports: 2 } as never);
  mocked.communities.moderation.hiddenPhotos.mockResolvedValue({ items: [], withheld: 0 });
  mocked.conversations.list.mockResolvedValue({ conversations: [], nextCursor: null });
  mocked.reports.options.mockResolvedValue({ community: null });
  mocked.me.saved.posts.mockResolvedValue({ items: [], nextCursor: null });
  mocked.me.saved.comments.mockResolvedValue({ items: [], nextCursor: null });
  mocked.auth.emailLinks.checkReset.mockResolvedValue({ email: "ada@example.test", username: "ada", minLength: 12 });
});
afterEach(() => client.clear());

const useFeedForTest = () => {
  const query = useFeed("new");
  void query.data;
  return query;
};

describe("coming back to the app", () => {
  it("reloads what is older than 30 seconds, once, and nothing after a quick switch", async () => {
    await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(client.getQueryData(postKeys.homeFeed("new"))).toBeDefined());
    clearCalls();

    await awayFor(5_000);
    await settle();
    expect(api.feed).not.toHaveBeenCalled();

    await awayFor(31_000);
    await settle();
    expect(api.feed).toHaveBeenCalledTimes(1);
  });

  it("doesn't count an iPhone's inactive state as leaving", async () => {
    await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(client.getQueryData(postKeys.homeFeed("new"))).toBeDefined());
    await client.invalidateQueries({ refetchType: "none" });
    clearCalls();
    await setAppState("inactive");
    await setAppState("active");
    await settle();
    expect(api.feed).not.toHaveBeenCalled();
  });

  it("leaves a list with more pages alone, until a long break", async () => {
    const { result } = await renderHook(useFeedForTest, { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await act(async () => void (await result.current.fetchNextPage()));
    await waitFor(() => expect(loadedPages()).toBe(2));
    clearCalls();
    await awayFor(LONG_BREAK_MS - 1_000);
    await settle();
    expect(api.feed).not.toHaveBeenCalled();
    expect(loadedPages()).toBe(2);
  });

  it("starts a post list again from the top after a long break", async () => {
    // A short list asks for its next page at once, so this feed has to end.
    mocked.feed.mockResolvedValue({ ...feedPage(), nextCursor: null });
    const Feed = () => <PostList query={useFeed("new")} queryKey={postKeys.homeFeed("new")} context="feed" empty={{ icon: () => null, title: "", description: "" } as never} />;
    await show(<Feed />);
    await screen.findByText("Post 0");
    await act(async () => {
      client.setQueryData(postKeys.homeFeed("new"), { pages: [feedPage(), { ...feedPage("c1"), nextCursor: null }], pageParams: [[], ["c1"]] });
    });
    clearCalls();
    mocked.feed.mockResolvedValue({ items: [makePost({ id: "new", title: "This morning's news" })], nextCursor: null });

    await awayFor(LONG_BREAK_MS);
    expect(await screen.findByText("This morning's news")).toBeOnTheScreen();
    expect(api.feed).toHaveBeenCalledTimes(1);
    expect(loadedPages()).toBe(1);
  });

  it("reloads a post's comments, but not once more were loaded or one was sent", async () => {
    const list = (extra: object): CommentList => ({ items: [makeComment({ id: "a" })], nextCursor: null, sent: [], ...extra });
    await show(<PostScreen />);
    await screen.findByText("First words");
    clearCalls();
    await awayFor(31_000);
    await settle();
    expect(api.posts.comments).toHaveBeenCalledTimes(1);

    mocked.posts.comments.mockResolvedValue({ items: [makeComment({ id: "z", body: "Last words" })], nextCursor: null });
    await fireEvent.press(screen.getByRole("button", { name: "Load more comments" }));
    await screen.findByText("Last words");
    clearCalls();
    await awayFor(31_000);
    await settle();
    expect(api.posts.comments).not.toHaveBeenCalled();
    expect(screen.getByText("Last words")).toBeOnTheScreen();

    await act(async () => {
      client.setQueryData(commentKeys.list("p1"), list({ sent: ["a"] }));
    });
    await awayFor(31_000);
    await settle();
    expect(api.posts.comments).not.toHaveBeenCalled();
  });

  it("asks only once for removed photos and the report form", async () => {
    await renderHook(() => [useHiddenPhotos("chess", "p1", true), useReportOptions({ kind: "post", id: "p1" })], { wrapper });
    await waitFor(() => expect(api.communities.moderation.hiddenPhotos).toHaveBeenCalledTimes(1));
    await settle();
    await awayFor(31_000);
    await settle();
    expect(api.communities.moderation.hiddenPhotos).toHaveBeenCalledTimes(1);
    expect(api.reports.options).toHaveBeenCalledTimes(1);
  });

  it("keeps the password reset form when there is no connection", async () => {
    await show(<ResetPasswordScreen />);
    await fireEvent.changeText(await screen.findByLabelText("New password"), "correct horse battery");
    mocked.auth.emailLinks.checkReset.mockRejectedValue(offline);
    await awayFor(60_000);
    await settle();
    expect(screen.getByLabelText("New password").props.value).toBe("correct horse battery");
    expect(api.auth.emailLinks.checkReset).toHaveBeenCalledTimes(1);
  });

  it("keeps the content when the reload fails", async () => {
    await show(<ProfileScreen />);
    await screen.findByText("Engines");
    mocked.users.get.mockRejectedValue(offline);
    mocked.users.posts.mockRejectedValue(offline);
    await awayFor(31_000);
    await waitFor(() => expect(client.getQueryState(profileKeys.detail("ada"))?.status).toBe("error"), { timeout: 4_000 });
    expect(screen.getByText("Engines")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load this profile")).toBeNull();
  });
});

describe("the pull spinner", () => {
  it.each([
    ["the profile", <ProfileScreen key="p" />, () => api.users.get],
    ["the communities list", <CommunitiesScreen key="c" />, () => api.communities.list],
    ["the inbox", <InboxScreen key="i" />, () => api.conversations.list],
    ["a post", <PostScreen key="o" />, () => api.posts.get],
  ])("shows on %s for a pull only", async (_, ui, loader) => {
    await show(ui);
    await waitFor(() => expect(pullControl()).toBeDefined());
    await settle();
    let finish!: () => void;
    const load = jest.mocked(loader() as jest.Mock);
    const answer = await load.mock.results[0].value;
    load.mockImplementation(() => new Promise((resolve) => (finish = () => resolve(answer))));

    await act(async () => void client.invalidateQueries());
    expect(pullControl()!.refreshing).toBe(false);
    await act(async () => finish());
    await settle();

    await pull();
    expect(pullControl()!.refreshing).toBe(true);
    await act(async () => finish());
    await waitFor(() => expect(pullControl()!.refreshing).toBe(false));
  });
});

describe("pulling down", () => {
  /** Which of these a pull loads. */
  const loadedByPull = async (loaders: Record<string, unknown>) => {
    await settle();
    clearCalls();
    await pull();
    await settle();
    return Object.keys(loaders).filter((name) => (loaders[name] as jest.Mock).mock.calls.length > 0);
  };
  const profileLoads = () => ({ profile: api.users.get, posts: api.users.posts, comments: api.users.comments });

  it.each([
    ["Posts", ["profile", "posts"]],
    ["Comments", ["profile", "comments"]],
    ["Communities", ["profile"]],
    ["About", ["profile"]],
  ])("on a profile's %s reloads what is shown", async (tab, expected) => {
    await show(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: tab }));
    expect(await loadedByPull(profileLoads())).toEqual(expected);
  });

  it.each([
    ["Posts", ["community", "reports", "posts"]],
    ["About", ["community", "reports"]],
  ])("on a community's %s reloads what is shown", async (tab, expected) => {
    await show(<CommunityScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: tab }));
    const loaders = { community: api.communities.get, reports: api.communities.moderation.panel, posts: api.communities.posts };
    expect(await loadedByPull(loaders)).toEqual(expected);
  });

  it.each([
    ["Posts", ["posts"]],
    ["Comments", ["comments"]],
  ])("on Saved's %s reloads what is shown", async (tab, expected) => {
    await show(<SavedScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: tab }));
    expect(await loadedByPull({ posts: api.me.saved.posts, comments: api.me.saved.comments })).toEqual(expected);
  });

  it("on a post reloads it and its comments", async () => {
    await show(<PostScreen />);
    await screen.findByText("First words");
    expect(await loadedByPull({ post: api.posts.get, comments: api.posts.comments })).toEqual(["post", "comments"]);
  });
});

describe("your own profile", () => {
  const doc = { type: "doc", content: [] } as unknown as RichTextDoc;
  const cases: [string, () => { mutateAsync: (input: never) => Promise<unknown> }, unknown, boolean][] = [
    ["posting", useSubmitPost, {}, true],
    ["deleting a post", useDeletePost, "p1", false],
    ["scheduling an event", () => useCreateEvent("chess"), {}, true],
    ["commenting", () => useAddComment("p1"), { content: doc }, false],
    ["editing a comment", () => useEditComment("p1"), { id: "a", content: doc }, false],
    ["deleting a comment", () => useDeleteComment("p1"), "a", false],
    ["creating a community", useCreateCommunity, { name: "go" }, false],
  ];
  beforeEach(() => {
    mocked.posts.create.mockResolvedValue(makePost({ id: "new" }) as never);
    mocked.posts.delete.mockResolvedValue(undefined as never);
    mocked.posts.comment.mockResolvedValue(makeComment({ id: "new" }));
    mocked.comments.edit.mockResolvedValue(makeComment({ id: "a" }));
    mocked.comments.delete.mockResolvedValue(undefined as never);
    mocked.communities.createEvent.mockResolvedValue({} as never);
    mocked.communities.create.mockResolvedValue({} as never);
    mocked.communities.setMembership.mockResolvedValue({ isMember: true, memberCount: 2 });
  });
  const withProfile = <T,>(hook: () => T) => {
    const profileData = useProfile("ada").data;
    const posts = useProfilePosts("ada").data;
    return { ready: !!profileData && !!posts, action: hook() };
  };

  it.each(cases)("is current after %s", async (_, hook, input, posts) => {
    const { result } = await renderHook(() => withProfile(hook), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    clearCalls();
    await act(async () => void (await result.current.action.mutateAsync(input as never)));
    await settle();
    expect(api.users.get).toHaveBeenCalledTimes(1);
    expect(api.users.posts).toHaveBeenCalledTimes(posts ? 1 : 0);
  });

  it("is current after joining a community", async () => {
    const { result } = await renderHook(() => withProfile(() => useMembership("chess", { isMember: false, memberCount: 1 })), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    clearCalls();
    await act(async () => result.current.action.setMember(true));
    await settle();
    expect(api.users.get).toHaveBeenCalledTimes(1);
  });
});
