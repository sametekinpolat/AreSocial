import { NOTHING_HIDDEN } from "@aresocial/shared/validations/profile-privacy";
import { ACCOUNT_BEING_DELETED } from "@aresocial/shared/validations/account-deletion";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { UserProfileResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import ProfileScreen from "@/app/(app)/u/[username]";
import { PostCard } from "@/components/post/post-card";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { LECTURER_BADGE, makePost } from "./fixtures";
import { GLOBAL_MODERATOR_BADGE } from "@aresocial/shared/badges";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ username: "ada" }),
  Stack: { Screen: () => null },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    users: { get: jest.fn(), posts: jest.fn(), comments: jest.fn() },
    me: { updateProfile: jest.fn() },
    posts: { vote: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const reload = jest.fn(async () => {});
const signedIn = (user: { id: string; username: string | null; name: string | null } | null) =>
  jest.mocked(useSession).mockReturnValue({
    status: user ? "signed-in" : "signed-out",
    user: user ? { ...user, image: null } : null,
    reload,
  } as unknown as ReturnType<typeof useSession>);

function makeProfile(overrides: Partial<UserProfileResponse> = {}): UserProfileResponse {
  return {
    user: {
      id: "u-ada",
      username: "ada",
      name: "Ada Lovelace",
      image: null,
      bannerImageUrl: null,
      postKarma: 1200,
      commentKarma: 300,
      createdAt: "2026-03-01T10:00:00.000Z",
    },
    isOwnProfile: false,
    viewerHasBlocked: false,
    hidden: NOTHING_HIDDEN,
    hiddenFromOthers: NOTHING_HIDDEN,
    stats: { posts: 1, comments: 1, communities: 1 },
    communities: [{ id: "c1", name: "cs_students", description: "CS at uni", isNsfw: false, memberCount: 42, viewerIsMember: true }],
    moderates: [{ name: "cs_students", role: "owner" }],
    badges: [],
    ...overrides,
  };
}

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  signedIn(null);
  jest.mocked(api.users.get).mockResolvedValue(makeProfile());
  jest.mocked(api.users.posts).mockResolvedValue({ items: [makePost({ title: "Engines and looms", authorHandle: "ada" })], nextCursor: null });
  jest.mocked(api.users.comments).mockResolvedValue({
    items: [
      { id: "k1", body: "Notes on the engine", score: 5, createdAt: "2026-12-01T10:00:00.000Z", postId: "p9", postTitle: "Analytical", communityName: "cs_students", authorImage: null },
    ],
    nextCursor: "next",
  });
});

describe("profile screen", () => {
  it("shows the header, stats and posts", async () => {
    await wrap(<ProfileScreen />);
    expect(await screen.findByText("Ada Lovelace")).toBeOnTheScreen();
    expect(screen.getAllByText("u/ada")[0]).toBeOnTheScreen();
    expect(screen.getByText("Joined March 2026")).toBeOnTheScreen();
    expect(await screen.findByText("Engines and looms")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit profile" })).toBeNull();
    expect(api.users.posts).toHaveBeenCalledWith("ada", undefined);
  });

  it("pages through comments and opens each on its post (#419)", async () => {
    await wrap(<ProfileScreen />);
    await screen.findByText("Ada Lovelace");
    await fireEvent.press(screen.getByRole("tab", { name: "Comments" }));
    expect(await screen.findByText("Notes on the engine")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Show more comments" }));
    await waitFor(() => expect(api.users.comments).toHaveBeenLastCalledWith("ada", "next"));
    await fireEvent.press(screen.getAllByRole("link", { name: /Notes on the engine/ })[0]);
    expect(router.push).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p9", comment: "k1" } });
  });

  it("lists communities and karma with the moderated communities", async () => {
    await wrap(<ProfileScreen />);
    await screen.findByText("Ada Lovelace");
    await fireEvent.press(screen.getByRole("tab", { name: "Communities" }));
    expect(screen.getByText("Joined")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "About" }));
    expect(screen.getByText("1.5k")).toBeOnTheScreen();
    expect(screen.getByText("Owner")).toBeOnTheScreen();
  });

  it("offers Edit profile on your own profile", async () => {
    signedIn({ id: "u-ada", username: "ada", name: "Ada Lovelace" });
    jest.mocked(api.users.get).mockResolvedValue(makeProfile({ isOwnProfile: true }));
    await wrap(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Edit profile" }));
    expect(router.push).toHaveBeenCalledWith("/settings");
    expect(screen.getByText("That's you")).toBeOnTheScreen();
    // Settings changes the avatar and banner too, so nothing points to the web.
    await fireEvent.press(screen.getByRole("tab", { name: "About" }));
    expect(screen.getByText("1.5k")).toBeOnTheScreen();
    expect(screen.queryByText(/on the web/)).toBeNull();
  });

  it("hides posts and comments of someone you blocked", async () => {
    jest.mocked(api.users.get).mockResolvedValue(makeProfile({ viewerHasBlocked: true }));
    await wrap(<ProfileScreen />);
    expect(await screen.findByText(/You blocked u\/ada/)).toBeOnTheScreen();
    expect(api.users.posts).not.toHaveBeenCalled();
  });

  it("shows a notice in place of the lists they hid, and doesn't fetch them (#317)", async () => {
    jest.mocked(api.users.get).mockResolvedValue(
      makeProfile({
        hidden: { posts: true, comments: true, communities: true },
        stats: { posts: null, comments: null, communities: null },
        communities: [],
      })
    );
    await wrap(<ProfileScreen />);
    expect(await screen.findByText("u/ada has made their posts private.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Posts: private" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Comments" }));
    expect(screen.getByText("u/ada has made their comments private.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Communities" }));
    expect(screen.getByText("u/ada has made their communities private.")).toBeOnTheScreen();
    // Moderated communities stay listed.
    await fireEvent.press(screen.getByRole("tab", { name: "About" }));
    expect(screen.getByText("Owner")).toBeOnTheScreen();
    expect(api.users.posts).not.toHaveBeenCalled();
    expect(api.users.comments).not.toHaveBeenCalled();
  });

  it("marks lists hidden from others on your own profile (#317)", async () => {
    signedIn({ id: "u-ada", username: "ada", name: "Ada Lovelace" });
    jest.mocked(api.users.get).mockResolvedValue(
      makeProfile({ isOwnProfile: true, hiddenFromOthers: { posts: true, comments: false, communities: false } })
    );
    await wrap(<ProfileScreen />);
    expect(await screen.findByText("Engines and looms")).toBeOnTheScreen();
    expect(screen.getByText("Hidden from others. Only you and global moderators can see this list.")).toBeOnTheScreen();
  });

  it("says the account isn't available on a 404", async () => {
    jest.mocked(api.users.get).mockRejectedValue(new ApiRequestError("NOT_FOUND", "Gone.", 404));
    await wrap(<ProfileScreen />);
    expect(await screen.findByText("This account isn't available")).toBeOnTheScreen();
  });

  it("says the account is being deleted (#144)", async () => {
    jest.mocked(api.users.get).mockRejectedValue(new ApiRequestError("NOT_FOUND", ACCOUNT_BEING_DELETED, 404));
    await wrap(<ProfileScreen />);
    expect(await screen.findByText(ACCOUNT_BEING_DELETED)).toBeOnTheScreen();
    expect(screen.queryByText("This account isn't available")).toBeNull();
  });
});

describe("author names (#183)", () => {
  it("opens the profile from u/name", async () => {
    await wrap(<PostCard post={makePost({ authorHandle: "maya" })} context="community" />);
    await fireEvent.press(screen.getAllByRole("link", { name: "u/maya" })[0]);
    expect(router.push).toHaveBeenCalledWith({ pathname: "/u/[username]", params: { username: "maya" } });
  });

  it("shows a fallback name without u/ or a link", async () => {
    await wrap(<PostCard post={makePost({ authorHandle: "user_3f9a2c", authorUsername: null })} context="community" />);
    expect(screen.getByText("user_3f9a2c")).toBeOnTheScreen();
    expect(screen.queryByText(/u\/user_3f9a2c/)).toBeNull();
    expect(screen.queryByRole("link", { name: "user_3f9a2c" })).toBeNull();
  });

  it("shows all of their badges in the order the API sends (#304)", async () => {
    const team = { id: "b2", name: "Founder", description: "Started AreSocial", icon: "sparkles", color: "event", category: "PLATFORM_TEAM" } as const;
    jest.mocked(api.users.get).mockResolvedValue(makeProfile({ badges: [LECTURER_BADGE, GLOBAL_MODERATOR_BADGE, team] }));
    await wrap(<ProfileScreen />);
    await screen.findByText("Ada Lovelace");
    const badges = screen.getAllByTestId("user-badge");
    expect(badges.map((b) => b.props.accessibilityLabel)).toEqual([
      "Lecturer: Verified university staff",
      "Global moderator: Moderates AreSocial as a whole.",
      "Founder: Started AreSocial",
    ]);
    expect(screen.queryByRole("button", { name: /Assign badge/ })).toBeNull();
  });
});
