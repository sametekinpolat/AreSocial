import { NOTHING_HIDDEN } from "@aresocial/shared/validations/profile-privacy";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { UserProfileResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import BlockedScreen from "@/app/(app)/blocked";
import ReportScreen from "@/app/(app)/report";
import ProfileScreen from "@/app/(app)/u/[username]";
import { PostOptions } from "@/components/post/post-options";
import { api } from "@/lib/api";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** Report and Block in the app (#163): both app stores require them for user content. */

const mockParams: Record<string, string | undefined> = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  usePathname: () => "/report",
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    reports: { options: jest.fn(), create: jest.fn() },
    me: { blocks: { list: jest.fn(), set: jest.fn() } },
    users: { get: jest.fn(), posts: jest.fn(), comments: jest.fn() },
    posts: { delete: jest.fn() },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const pressAlert = async (text: string) => {
  const choice = (jest.mocked(Alert.alert).mock.lastCall![2] as AlertButton[]).find((b) => b.text === text)!;
  await act(async () => choice.onPress?.());
};

const post = makePost({ id: "p1", authorId: "u-maya", authorHandle: "maya", authorUsername: "maya" });
const RULES = { community: { name: "cs_students", rules: [{ id: "r1", title: "Be kind", description: "No insults." }] } };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, "alert");
  client = testQueryClient();
  mockSession.status = "signed-in";
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  jest.mocked(api.reports.options).mockResolvedValue(RULES);
  jest.mocked(api.reports.create).mockResolvedValue({ message: "Report sent.", duplicate: false });
  jest.mocked(api.me.blocks.set).mockImplementation(async (_id, blocked) => ({ blocked, message: blocked ? "Blocked" : "Unblocked" }));
});

describe("post options on someone else's post", () => {
  it("open the report form for the post", async () => {
    await wrap(<PostOptions post={post} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Report post"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/report", params: { kind: "post", id: "p1", subject: "this post" } });
  });

  it("offer no Block for an account being deleted (#144)", async () => {
    await wrap(<PostOptions post={{ ...post, authorId: "", authorHandle: "[deleted]", authorUsername: null }} />);
    await fireEvent.press(button("Post options"));
    expect(button("Report post")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Block/ })).toBeNull();
  });

  it("block the author after asking, and leave the post page", async () => {
    const onDeleted = jest.fn();
    await wrap(<PostOptions post={post} onDeleted={onDeleted} />);
    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Block u/maya"));
    expect(jest.mocked(Alert.alert).mock.lastCall![0]).toBe("Block u/maya?");

    await pressAlert("Cancel");
    expect(api.me.blocks.set).not.toHaveBeenCalled();

    await fireEvent.press(button("Post options"));
    await fireEvent.press(button("Block u/maya"));
    await pressAlert("Block");
    await waitFor(() => expect(api.me.blocks.set).toHaveBeenCalledWith("u-maya", true));
    expect(await screen.findByText("Blocked u/maya")).toBeOnTheScreen();
    expect(onDeleted).toHaveBeenCalled();
  });
});

describe("the report form", () => {
  it("sends a site-wide report with its follow-up answer and a note", async () => {
    Object.assign(mockParams, { kind: "comment", id: "c1", subject: "this comment" });
    await wrap(<ReportScreen />);
    expect(await screen.findByText(/What's wrong with this comment\?/)).toBeOnTheScreen();
    expect(api.reports.options).toHaveBeenCalledWith({ kind: "comment", id: "c1" });

    await fireEvent.press(await screen.findByRole("button", { name: "Harassment or bullying" }));
    const send = button("Send report");
    expect(send.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(screen.getByRole("radio", { name: "Me" }));
    await fireEvent.changeText(screen.getByLabelText("Anything to add?"), "  keeps messaging me  ");
    await fireEvent.press(button("Send report"));

    await waitFor(() =>
      expect(api.reports.create).toHaveBeenCalledWith(
        { kind: "comment", id: "c1" },
        { category: "HARASSMENT", ruleId: null, detail: "ME", note: "keeps messaging me" }
      )
    );
    expect(await screen.findByText("Report sent")).toBeOnTheScreen();
    expect(router.back).toHaveBeenCalled();
  });

  it("reports a broken community rule", async () => {
    Object.assign(mockParams, { kind: "post", id: "p1" });
    await wrap(<ReportScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Breaks c/cs_students rules" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Be kind" }));
    await fireEvent.press(button("Send report"));
    await waitFor(() =>
      expect(api.reports.create).toHaveBeenCalledWith({ kind: "post", id: "p1" }, { category: "COMMUNITY_RULE", ruleId: "r1", detail: null, note: null })
    );
  });

  it("goes back to the list of reasons", async () => {
    Object.assign(mockParams, { kind: "post", id: "p1" });
    await wrap(<ReportScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Hate" }));
    await fireEvent.press(button("Back"));
    expect(button("Breaks c/cs_students rules")).toBeTruthy();
  });

  it("shows the server's refusal when sending", async () => {
    Object.assign(mockParams, { kind: "post", id: "p1" });
    jest.mocked(api.reports.create).mockRejectedValue(new ApiRequestError("RATE_LIMITED", "You've sent a lot of reports.", 429));
    await wrap(<ReportScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Hate" }));
    await fireEvent.press(button("Send report"));
    expect(await screen.findByText("You've sent a lot of reports.")).toBeOnTheScreen();
    expect(router.back).not.toHaveBeenCalled();
  });

  it.each([
    ["1", true],
    [undefined, false],
  ])("says that moderators can still read a message you can't (#461): hidden=%s", async (hidden, shown) => {
    Object.assign(mockParams, { kind: "message", id: "m1", subject: "this message from u/deniz", hidden });
    await wrap(<ReportScreen />);
    expect(await screen.findByText(/What's wrong with this message from u\/deniz\?/)).toBeOnTheScreen();
    expect(!!screen.queryByText("You can't see this message any more, but moderators can still read it.")).toBe(shown);
  });

  it("says why the form can't open, for example on your own post", async () => {
    Object.assign(mockParams, { kind: "post", id: "p1" });
    jest.mocked(api.reports.options).mockRejectedValue(new ApiRequestError("INVALID", "You can't report your own post.", 400));
    await wrap(<ReportScreen />);
    expect(await screen.findByText("You can't report your own post.")).toBeOnTheScreen();
  });

  it("asks guests to log in, staying underneath the sign-in modal", async () => {
    mockSession.status = "signed-out";
    Object.assign(mockParams, { kind: "post", id: "p1" });
    await wrap(<ReportScreen />);
    expect(screen.getByText("Log in to continue")).toBeOnTheScreen();
    expect(router.push).not.toHaveBeenCalledWith("/login");
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(router.push).toHaveBeenCalledWith("/login");
  });
});

const profile = (overrides: Partial<UserProfileResponse> = {}): UserProfileResponse => ({
  user: { id: "u-ada", username: "ada", name: null, image: null, bannerImageUrl: null, postKarma: 1, commentKarma: 1, createdAt: "2026-03-01T10:00:00.000Z" },
  isOwnProfile: false,
  viewerHasBlocked: false,
  hidden: NOTHING_HIDDEN,
  hiddenFromOthers: NOTHING_HIDDEN,
  stats: { posts: 0, comments: 0, communities: 0 },
  communities: [],
  moderates: [],
  badges: [],
  ...overrides,
});

describe("profiles", () => {
  beforeEach(() => {
    mockParams.username = "ada";
    jest.mocked(api.users.posts).mockResolvedValue({ items: [], nextCursor: null });
  });

  it("offer Report user and Block", async () => {
    jest.mocked(api.users.get).mockResolvedValue(profile());
    await wrap(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Profile options" }));
    await fireEvent.press(button("Report user"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/report", params: { kind: "user", id: "u-ada", subject: "u/ada" } });

    await fireEvent.press(button("Profile options"));
    await fireEvent.press(button("Block u/ada"));
    await pressAlert("Block");
    await waitFor(() => expect(api.me.blocks.set).toHaveBeenCalledWith("u-ada", true));
  });

  it("let you unblock someone you blocked", async () => {
    jest.mocked(api.users.get).mockResolvedValue(profile({ viewerHasBlocked: true }));
    await wrap(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Unblock u/ada" }));
    await waitFor(() => expect(api.me.blocks.set).toHaveBeenCalledWith("u-ada", false));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("have no options on your own profile or for guests", async () => {
    jest.mocked(api.users.get).mockResolvedValue(profile({ isOwnProfile: true }));
    await wrap(<ProfileScreen />);
    await screen.findByText("u/ada");
    expect(screen.queryByRole("button", { name: "Profile options" })).toBeNull();
  });
});

describe("blocked people", () => {
  it("lists who you blocked, and unblocks", async () => {
    jest.mocked(api.me.blocks.list).mockResolvedValue([
      { id: "u-maya", username: "maya", handle: "maya", name: null, image: null, blockedAt: "2026-12-01T10:00:00.000Z" },
    ]);
    await wrap(<BlockedScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Unblock u/maya" }));
    await waitFor(() => expect(api.me.blocks.set).toHaveBeenCalledWith("u-maya", false));
    expect(await screen.findByText("Unblocked u/maya")).toBeOnTheScreen();
  });

  it("says when you haven't blocked anyone", async () => {
    jest.mocked(api.me.blocks.list).mockResolvedValue([]);
    await wrap(<BlockedScreen />);
    expect(await screen.findByText("You haven't blocked anyone")).toBeOnTheScreen();
  });
});
