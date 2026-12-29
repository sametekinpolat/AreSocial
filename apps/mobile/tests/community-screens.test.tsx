import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import type { CommunitiesResponse, CommunityListItem, CommunityResponse, CommunitySearchResponse } from "@aresocial/shared/api";
import CommunitiesScreen from "@/app/(app)/(tabs)/communities";
import CommunityScreen from "@/app/(app)/communities/[name]";
import CreateCommunityScreen from "@/app/(app)/create-community";
import ScheduleEventScreen from "@/app/(app)/schedule-event";
import { directoryKey, setCachedMembership } from "@/hooks/use-communities";
import { communityKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { useSession } from "@/providers/session";
import { cacheMyCommunities } from "./my-communities";
import { TestProviders, testQueryClient } from "./providers";

/** The community and event screens (#163), against a mocked API. */

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ name: "cs_students" })),
  Stack: { Screen: () => null },
}));
// The directory is a tab: its top bar is covered by app-shell.test.tsx.
jest.mock("@/components/layout/top-bar", () => ({ TopBar: () => null }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    communities: {
      list: jest.fn(),
      joined: jest.fn(),
      search: jest.fn(),
      get: jest.fn(),
      posts: jest.fn(),
      create: jest.fn(),
      setMembership: jest.fn(),
      invite: jest.fn(),
      createEvent: jest.fn(),
    },
    events: { rsvp: jest.fn() },
    feed: jest.fn(),
  },
}));
jest.mock("@/providers/session", () => ({ useSession: jest.fn() }));

const mocked = jest.mocked(api);
const signedIn = (id = "u-me") =>
  jest.mocked(useSession).mockReturnValue({ status: "signed-in", user: { id } } as ReturnType<typeof useSession>);

function item(overrides: Partial<CommunityListItem>): CommunityListItem {
  return {
    id: overrides.name ?? "c",
    name: "c",
    description: null,
    isNsfw: false,
    isClosed: false,
    memberCount: 1,
    postCount: 0,
    createdAt: "2026-11-01T10:00:00.000Z",
    isMember: false,
    isOwner: false,
    ...overrides,
  };
}

function community(overrides: { viewer?: Partial<CommunityResponse["viewer"]>; events?: CommunityResponse["events"] } = {}): CommunityResponse {
  return {
    community: {
      id: "c1",
      name: "cs_students",
      description: "Computer science",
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
    events: overrides.events ?? [],
    viewer: { isMember: false, canManageSettings: false, canManagePosts: false, canRestrictUsers: false, hasModerationAccess: false, isGlobalModerator: false, ...overrides.viewer },
  };
}

let client: QueryClient;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);

beforeEach(() => {
  client = testQueryClient();
  jest.clearAllMocks();
  signedIn();
  jest.mocked(useLocalSearchParams).mockReturnValue({ name: "cs_students" });
  mocked.communities.posts.mockResolvedValue({ items: [], nextCursor: null });
});

describe("the community directory", () => {
  beforeEach(() => {
    const chess = item({ name: "chess", description: "Weekly blitz", memberCount: 5, isMember: true });
    const hiking = item({ name: "hiking", memberCount: 30 });
    mocked.communities.list.mockImplementation(async (sort) => answer(sort === "popular" ? [hiking, chess] : [chess, hiking]));
    mocked.communities.joined.mockResolvedValue(answer([chess]));
  });

  const answer = (communities: CommunityListItem[], nextCursor: string | null = null): CommunitiesResponse => ({ communities, nextCursor });
  const names = () => screen.queryAllByRole("link").map((l) => l.props.accessibilityLabel);
  const reachEnd = () => act(async () => void fireEvent(screen.getByTestId("communities"), "endReached"));

  it("shows Popular and New in the server's order, and asks for New when you open it", async () => {
    await wrap(<CommunitiesScreen />);
    await screen.findAllByRole("link");
    expect(names()).toEqual(["c/hiking", "c/chess"]);
    expect(mocked.communities.list.mock.calls).toEqual([["popular", undefined]]);

    await fireEvent.press(screen.getByText("New"));
    await waitFor(() => expect(names()).toEqual(["c/chess", "c/hiking"]));
    expect(mocked.communities.list).toHaveBeenLastCalledWith("new", undefined);
    expect(mocked.communities.search).not.toHaveBeenCalled();
  });

  it("loads the next page at the end, shows a repeated community once, and stops after the last (#426)", async () => {
    mocked.communities.list.mockImplementation(async (_sort, cursor) =>
      cursor ? answer([item({ name: "b" }), item({ name: "c" })]) : answer([item({ name: "a" }), item({ name: "b" })], "next")
    );
    await wrap(<CommunitiesScreen />);
    await screen.findByRole("link", { name: "c/a" });
    await reachEnd();
    await waitFor(() => expect(names()).toEqual(["c/a", "c/b", "c/c"]));
    await reachEnd();
    expect(mocked.communities.list.mock.calls).toEqual([["popular", undefined], ["popular", "next"]]);
  });

  it("keeps the list when the next page fails, and tries again (#426)", async () => {
    mocked.communities.list.mockResolvedValueOnce(answer([item({ name: "a" })], "next")).mockRejectedValueOnce(new ApiRequestError("NETWORK", "offline", 0));
    await wrap(<CommunitiesScreen />);
    await screen.findByRole("link", { name: "c/a" });
    await reachEnd();
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(names()).toEqual(["c/a"]);

    mocked.communities.list.mockResolvedValue(answer([item({ name: "b" })]));
    await fireEvent.press(retry);
    await waitFor(() => expect(names()).toEqual(["c/a", "c/b"]));
    expect(mocked.communities.list).toHaveBeenLastCalledWith("popular", "next");
  });

  it("reloads only the top page on a pull (#426)", async () => {
    mocked.communities.list.mockImplementation(async (_sort, cursor) => (cursor ? answer([item({ name: "b" })]) : answer([item({ name: "a" })], "next")));
    await wrap(<CommunitiesScreen />);
    await screen.findByRole("link", { name: "c/a" });
    await reachEnd();
    await screen.findByRole("link", { name: "c/b" });
    await act(async () => screen.getByTestId("communities").props.refreshControl.props.onRefresh());
    await waitFor(() => expect(names()).toEqual(["c/a"]));
    expect(mocked.communities.list.mock.calls).toEqual([["popular", undefined], ["popular", "next"], ["popular", undefined]]);
  });

  describe("Joined (#426)", () => {
    // The tab, not the "Joined" button on a card, which shows as soon as the list has loaded.
    const openJoined = async (label: string) => fireEvent.press(await screen.findByRole("tab", { name: label }));

    it("shows every community you're in, most members first, also ones Popular hasn't loaded", async () => {
      mocked.communities.joined.mockResolvedValue(
        answer([item({ name: "small", memberCount: 2, isMember: true }), item({ name: "old_closed", memberCount: 90, isMember: true, isClosed: true })])
      );
      await wrap(<CommunitiesScreen />);
      await openJoined("Joined 2");
      expect(names()).toEqual(["c/old_closed", "c/small"]);
    });

    it("drops a community you leave at once, and brings it back if leaving fails", async () => {
      await wrap(<CommunitiesScreen />);
      await openJoined("Joined 1");
      await act(async () => setCachedMembership(client, "chess", { isMember: false, memberCount: 4 }));
      await waitFor(() => expect(names()).toEqual([]));
      expect(screen.getByText("Joined")).toBeOnTheScreen();
      await act(async () => setCachedMembership(client, "chess", { isMember: true, memberCount: 5 }));
      await waitFor(() => expect(names()).toEqual(["c/chess"]));
    });

    it("adds one you join, without moving Popular", async () => {
      mocked.communities.setMembership.mockResolvedValue({ isMember: true, memberCount: 31 });
      await wrap(<CommunitiesScreen />);
      await screen.findByText("Joined 1");
      mocked.communities.joined.mockResolvedValue(
        answer([item({ name: "chess", memberCount: 5, isMember: true }), item({ name: "hiking", memberCount: 31, isMember: true })])
      );
      await fireEvent.press(screen.getByRole("button", { name: "Join c/hiking" }));
      expect(await screen.findByText("Joined 2")).toBeOnTheScreen();
      expect(mocked.communities.list).toHaveBeenCalledTimes(1);
      await openJoined("Joined 2");
      expect(names()).toEqual(["c/hiking", "c/chess"]);
    });

    it("never says you joined none while loading or after an error", async () => {
      let fail!: (error: unknown) => void;
      mocked.communities.joined.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
      await wrap(<CommunitiesScreen />);
      await openJoined("Joined");
      expect(screen.getByLabelText("Loading communities")).toBeOnTheScreen();
      await act(async () => fail(new ApiRequestError("NETWORK", "offline", 0)));
      expect(await screen.findByText("Couldn't load communities")).toBeOnTheScreen();
      expect(screen.queryByText("You haven't joined any yet")).toBeNull();

      mocked.communities.joined.mockResolvedValue(answer([]));
      await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByText("You haven't joined any yet")).toBeOnTheScreen();
    });
  });

  describe("its search (#421)", () => {
    const found = (communities: CommunityListItem[], nameCheck: CommunitySearchResponse["nameCheck"] = null, more = false) =>
      ({ communities, more, nameCheck, nextCursor: null }) satisfies CommunitySearchResponse;
    const type = (text: string) => fireEvent.changeText(screen.getByLabelText("Search communities"), text);
    const links = () => screen.queryAllByRole("link").map((l) => l.props.accessibilityLabel);

    beforeEach(async () => {
      await wrap(<CommunitiesScreen />);
      await screen.findAllByRole("link");
    });

    it("asks the server, so it finds communities that aren't loaded", async () => {
      mocked.communities.search.mockResolvedValue(found([item({ name: "Board_Games" })], { name: "board_games", taken: true }, true));
      await type(" board  games ");
      expect(await screen.findByRole("link", { name: "c/Board_Games" })).toBeOnTheScreen();
      expect(links()).toEqual(["c/Board_Games"]);
      expect(mocked.communities.search.mock.calls).toEqual([["board games"]]);
      expect(screen.getByText("These are the best matches. Type more to narrow it down.")).toBeOnTheScreen();
      expect(screen.queryByText(/^Create c/)).toBeNull();

      await type("");
      expect(links()).toEqual(["c/hiking", "c/chess"]);
    });

    it("shows yours first on Joined, then the others", async () => {
      mocked.communities.search.mockResolvedValue(found([item({ name: "chess_club" }), item({ name: "chess", isMember: true })]));
      await fireEvent.press(screen.getByText("Joined 1"));
      await type("chess");
      expect(await screen.findByRole("header", { name: "Your communities" })).toBeOnTheScreen();
      expect(screen.getByRole("header", { name: "Other communities" })).toBeOnTheScreen();
      expect(links()).toEqual(["c/chess", "c/chess_club"]);
    });

    it("offers a free name, but only once the search has finished", async () => {
      let answer!: (response: CommunitySearchResponse) => void;
      mocked.communities.search.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      await type("Board Games!");
      await waitFor(() => expect(mocked.communities.search).toHaveBeenCalled());
      expect(screen.getByLabelText("Searching communities")).toBeOnTheScreen();
      expect(screen.queryByText("Nothing matches")).toBeNull();

      answer(found([], { name: "Board_Games", taken: false }));
      await fireEvent.press(await screen.findByText("Create c/Board_Games"));
      expect(router.push).toHaveBeenCalledWith({ pathname: "/create-community", params: { name: "Board_Games" } });

      // An answer for the older text says nothing about the new one.
      mocked.communities.search.mockReturnValue(new Promise(() => {}));
      await type("Board Games 2");
      expect(screen.queryByText(/^Create c/)).toBeNull();
      expect(screen.queryByText("Nothing matches")).toBeNull();
    });

    it("offers nothing for a taken name or text that makes no name", async () => {
      mocked.communities.search.mockResolvedValue(found([], { name: "gone_club", taken: true }));
      await type("gone club");
      expect(await screen.findByText("No community matches “gone club”, but the name c/gone_club is already taken.")).toBeOnTheScreen();
      expect(screen.queryByText(/^Create c/)).toBeNull();

      mocked.communities.search.mockResolvedValue(found([]));
      await type("!?");
      expect(await screen.findByText("No community matches “!?”. Try another word.")).toBeOnTheScreen();
      expect(screen.queryByText(/^Create c/)).toBeNull();
    });

    it("says why a search failed and tries again", async () => {
      const message = "You're searching very fast. Please wait a moment and try again.";
      mocked.communities.search.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", message, 429));
      await type("board games");
      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.queryByText("Nothing matches")).toBeNull();

      mocked.communities.search.mockResolvedValue(found([item({ name: "Board_Games" })]));
      await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
      expect(await screen.findByRole("link", { name: "c/Board_Games" })).toBeOnTheScreen();
    });
  });

  it("hides Joined from guests and sends them to log in to create one", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out", user: null } as unknown as ReturnType<typeof useSession>);
    await wrap(<CommunitiesScreen />);
    await screen.findAllByRole("link");
    expect(screen.queryByRole("tab", { name: /^Joined/ })).toBeNull();
    expect(mocked.communities.joined).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText("Start a community"));
    expect(router.push).toHaveBeenCalledWith("/login");
  });

  it("shows why when the list can't load", async () => {
    mocked.communities.list.mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await wrap(<CommunitiesScreen />);
    expect(await screen.findByText("Couldn't load communities")).toBeOnTheScreen();
  });
});

describe("the community page", () => {
  it("joins from the header and refreshes the page", async () => {
    mocked.communities.get.mockResolvedValueOnce(community());
    const joined = community({ viewer: { isMember: true } });
    mocked.communities.get.mockResolvedValue({ ...joined, community: { ...joined.community, memberCount: 11 } });
    mocked.communities.setMembership.mockResolvedValue({ isMember: true, memberCount: 11 });
    await wrap(<CommunityScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Join c/cs_students" }));
    expect(mocked.communities.setMembership).toHaveBeenCalledWith("cs_students", true);
    expect(await screen.findByText("Joined c/cs_students")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Joined" })).toBeOnTheScreen();
    expect(screen.getByText("11 members")).toBeOnTheScreen();
    await waitFor(() => expect(mocked.communities.get).toHaveBeenCalledTimes(2));
  });

  it("asks before leaving", async () => {
    mocked.communities.get.mockResolvedValue(community({ viewer: { isMember: true } }));
    mocked.communities.setMembership.mockResolvedValue({ isMember: false, memberCount: 9 });
    await wrap(<CommunityScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Joined" }));
    expect(mocked.communities.setMembership).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Leave c/cs_students" }));
    expect(mocked.communities.setMembership).toHaveBeenCalledWith("cs_students", false);
  });

  it("shows Owner and no Join or Leave to the owner", async () => {
    signedIn("u-owner");
    mocked.communities.get.mockResolvedValue(community({ viewer: { isMember: true } }));
    await wrap(<CommunityScreen />);
    expect(await screen.findByLabelText("You own c/cs_students")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Joined" })).toBeNull();
  });

  it("tells a banned person so instead of offering Join (#401)", async () => {
    mocked.communities.get.mockResolvedValue(community({ viewer: { isBanned: true } }));
    await wrap(<CommunityScreen />);

    expect(await screen.findByText("You are banned from this community.")).toBeOnTheScreen();
    expect(screen.getByText("Banned")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    expect(screen.queryByText(/to start posting/)).toBeNull();
  });

  it("offers Join when the server doesn't say whether you're banned (#401)", async () => {
    mocked.communities.get.mockResolvedValue(community());
    await wrap(<CommunityScreen />);
    expect(await screen.findByRole("button", { name: "Join c/cs_students" })).toBeOnTheScreen();
    expect(screen.queryByText("Banned")).toBeNull();
  });

  it("shows the ban after a refused Join, when it came after the screen loaded (#401)", async () => {
    mocked.communities.get.mockResolvedValueOnce(community()).mockResolvedValue(community({ viewer: { isBanned: true } }));
    mocked.communities.setMembership.mockRejectedValue(new ApiRequestError("FORBIDDEN", "You are banned from this community.", 403));
    await wrap(<CommunityScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Join c/cs_students" }));
    expect(await screen.findByText("Banned")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
  });

  it("shows a closed community as read-only: no Join, composer, RSVP, scheduling or invites (#196)", async () => {
    const start = new Date(Date.now() + 86_400_000).toISOString();
    const closed = community({
      viewer: { isMember: true, canManagePosts: true },
      events: [
        { id: "e1", title: "Study night", description: null, startTime: start, endTime: start, postId: "p1", participantCount: 2, isParticipating: false },
      ],
    });
    mocked.communities.get.mockResolvedValue({ ...closed, community: { ...closed.community, isClosed: true } });
    await wrap(<CommunityScreen />);

    expect(await screen.findByText(/This community is closed/)).toBeOnTheScreen();
    expect(screen.getByText("Closed")).toBeOnTheScreen();
    expect(screen.queryByText(/to start posting/)).toBeNull();
    // Members can still leave.
    expect(screen.getByRole("button", { name: "Joined" })).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("About"));
    expect(screen.getByText("Study night")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Schedule an event" })).toBeNull();
    expect(screen.queryByRole("button", { name: "RSVP to Study night" })).toBeNull();
    expect(screen.queryByText(/Invite/)).toBeNull();
  });

  it("offers no Join to non-members of a closed community", async () => {
    const closed = community();
    mocked.communities.get.mockResolvedValue({ ...closed, community: { ...closed.community, isClosed: true } });
    await wrap(<CommunityScreen />);
    expect(await screen.findByText(/This community is closed/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Join c/cs_students" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
  });

  it("asks guests to log in from the callout", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out", user: null } as unknown as ReturnType<typeof useSession>);
    mocked.communities.get.mockResolvedValue(community());
    await wrap(<CommunityScreen />);
    expect(await screen.findByText("Log in to post, vote and RSVP.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(router.push).toHaveBeenCalledWith("/login");
  });

  it("lets moderators schedule events and members RSVP and invite, on the About tab", async () => {
    // Just after midnight on the 15th in Istanbul (#360).
    const start = "2100-01-14T22:00:00.000Z";
    mocked.communities.get.mockResolvedValue(
      community({
        viewer: { isMember: true, canManagePosts: true },
        events: [
          { id: "e1", title: "Study night", description: null, startTime: start, endTime: start, postId: "p1", participantCount: 2, isParticipating: false },
        ],
      })
    );
    mocked.events.rsvp.mockResolvedValue({ going: true, participantCount: 3 });
    mocked.communities.invite.mockResolvedValue({ message: "Invite sent to ada." });
    await wrap(<CommunityScreen />);
    await fireEvent.press(await screen.findByText("About"));

    expect(screen.getByText("Jan")).toBeOnTheScreen();
    expect(screen.getByText("15")).toBeOnTheScreen();
    expect(screen.getByText("01:00 · 2 going")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Schedule an event" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/schedule-event", params: { name: "cs_students" } });

    await fireEvent.press(screen.getByRole("button", { name: "RSVP to Study night" }));
    expect(mocked.events.rsvp).toHaveBeenCalledWith("e1", true);
    expect(await screen.findByText(/3 going/)).toBeOnTheScreen();

    // The list makes room for the keyboard (#365).
    expect(screen.container.queryAll((element) => "bottomOffset" in element.props)[0]?.props).toMatchObject({ keyboardShouldPersistTaps: "handled" });
    await fireEvent.changeText(screen.getByLabelText("Username to invite"), "ada");
    await fireEvent.press(screen.getByRole("button", { name: "Invite" }));
    expect(mocked.communities.invite).toHaveBeenCalledWith("cs_students", "ada");
    expect(await screen.findByText("Invite sent to ada.")).toBeOnTheScreen();
  });

  it("shows the server's reason when an invite fails, and no Schedule button to plain members", async () => {
    mocked.communities.get.mockResolvedValue(community({ viewer: { isMember: true } }));
    mocked.communities.invite.mockRejectedValue(new ApiRequestError("NOT_FOUND", "User not found.", 404));
    await wrap(<CommunityScreen />);
    await fireEvent.press(await screen.findByText("About"));
    expect(screen.queryByRole("button", { name: "Schedule an event" })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Username to invite"), "nobody");
    await fireEvent.press(screen.getByRole("button", { name: "Invite" }));
    expect(await screen.findByText("User not found.")).toBeOnTheScreen();
  });

  it("has no invite form for non-members", async () => {
    mocked.communities.get.mockResolvedValue(community());
    await wrap(<CommunityScreen />);
    await fireEvent.press(await screen.findByText("About"));
    expect(screen.queryByLabelText("Username to invite")).toBeNull();
  });
});

describe("the flair filter (#320)", () => {
  const withFlairs = (): CommunityResponse => {
    const data = community();
    return {
      ...data,
      community: { ...data.community, flairs: [{ id: "f1", name: "Exam", colorHex: "#FF4A47" }, { id: "f2", name: "Event", colorHex: null }] },
    };
  };

  it("filters the feed by a flair, and back to all", async () => {
    mocked.communities.get.mockResolvedValue(withFlairs());
    await wrap(<CommunityScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Exam posts" }));
    await waitFor(() => expect(mocked.communities.posts).toHaveBeenCalledWith("cs_students", "new", undefined, "f1"));
    expect(await screen.findByText("No posts with this flair")).toBeOnTheScreen();

    // Tapping the picked flair again shows everything.
    await fireEvent.press(screen.getByRole("button", { name: "Exam posts" }));
    expect(screen.getByRole("button", { name: "All" })).toBeSelected();
    expect(mocked.communities.posts).toHaveBeenLastCalledWith("cs_students", "new", undefined, undefined);
  });

  it("opens filtered when a post's flair chip sent it here", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ name: "cs_students", flair: "f2" });
    mocked.communities.get.mockResolvedValue(withFlairs());
    await wrap(<CommunityScreen />);
    expect(await screen.findByRole("button", { name: "Event posts" })).toBeSelected();
    expect(mocked.communities.posts).toHaveBeenCalledWith("cs_students", "new", undefined, "f2");
    expect(mocked.communities.posts).not.toHaveBeenCalledWith("cs_students", "new", undefined, undefined);
  });

  it("shows no filter for a community without flairs", async () => {
    mocked.communities.get.mockResolvedValue(community());
    await wrap(<CommunityScreen />);
    await screen.findByText("c/cs_students");
    expect(screen.queryByLabelText("Filter by flair")).toBeNull();
  });
});

describe("creating a community", () => {
  it("cleans up the name, checks it, then opens the new community", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ name: "Board Games!" });
    mocked.communities.create.mockResolvedValue({ name: "Board_Games" });
    client.setQueryData<CommunitiesResponse>(directoryKey, { communities: [], nextCursor: null });
    const loadMine = cacheMyCommunities(client);
    await wrap(<CreateCommunityScreen />);

    const name = screen.getByLabelText("Name");
    expect(name.props.value).toBe("Board_Games");

    await fireEvent.changeText(name, "ab");
    expect(screen.getByText("At least 3 characters.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create community" })).toBeDisabled();

    await fireEvent.changeText(name, "Board Games");
    await fireEvent.changeText(screen.getByLabelText("Description (optional)"), "  Catan  ");
    await fireEvent.press(screen.getByRole("button", { name: "Create community" }));
    expect(mocked.communities.create).toHaveBeenCalledWith({ name: "Board_Games", description: "Catan" });
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "Board_Games" } })
    );
    expect(client.getQueryState(directoryKey)?.isInvalidated).toBe(true);
    expect(loadMine).toHaveBeenCalledTimes(1); // for the composer and the sidebar (#490)
  });

  it("shows the server's reason when the name is taken, and opens the community that has it", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({});
    mocked.communities.search.mockResolvedValue({
      communities: [item({ name: "chess_club" }), item({ name: "Chess" })],
      more: false,
      nameCheck: { name: "chess", taken: true },
      nextCursor: null,
    });
    mocked.communities.create.mockRejectedValue(new ApiRequestError("CONFLICT", "This community name is already taken.", 409));
    await wrap(<CreateCommunityScreen />);
    await fireEvent.changeText(screen.getByLabelText("Name"), "chess");
    await fireEvent.press(screen.getByRole("button", { name: "Create community" }));
    expect(await screen.findByText("This community name is already taken.")).toBeOnTheScreen();
    expect(router.replace).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole("button", { name: "Open c/Chess" }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "Chess" } });
  });
});

describe("scheduling an event", () => {
  it("needs a title, then sends UTC times and opens the announcement", async () => {
    mocked.communities.createEvent.mockResolvedValue({ eventId: "e1", postId: "p9" });
    client.setQueryData(communityKeys.detail("cs_students"), community());
    await wrap(<ScheduleEventScreen />);

    await fireEvent.press(screen.getByRole("button", { name: "Schedule event" }));
    expect(screen.getByText("Give it a title (at least 3 characters).")).toBeOnTheScreen();
    expect(mocked.communities.createEvent).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Title"), "  Study night ");
    await fireEvent.press(screen.getByLabelText("3 hours"));
    expect(screen.getByLabelText("End time, 24-hour").props.value).toBe("21:00");
    await fireEvent.press(screen.getByRole("button", { name: "Schedule event" }));

    const [name, input] = mocked.communities.createEvent.mock.calls[0];
    expect(name).toBe("cs_students");
    expect(input.title).toBe("Study night");
    expect(input.description).toBeUndefined();
    expect(Date.parse(input.endTime) - Date.parse(input.startTime)).toBe(3 * 3_600_000);
    expect(input.startTime).toMatch(/T15:00:00\.000Z$/); // 18:00 in Istanbul (#360)
    expect(Date.parse(input.startTime)).toBeGreaterThan(Date.now());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p9" } }));
    expect(client.getQueryState(communityKeys.detail("cs_students"))?.isInvalidated).toBe(true);
  });

  it("marks events that run past midnight and refuses bad times", async () => {
    await wrap(<ScheduleEventScreen />);
    await fireEvent.changeText(screen.getByLabelText("Title"), "Late show");
    await fireEvent.changeText(screen.getByLabelText("Start time, 24-hour"), "23:00");
    await fireEvent.changeText(screen.getByLabelText("End time, 24-hour"), "01:00");
    expect(screen.getByText("Ends the next day")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Start time, 24-hour"), "25:00");
    await fireEvent.press(screen.getByRole("button", { name: "Schedule event" }));
    expect(screen.getByText("Pick a date, start and end time.")).toBeOnTheScreen();
    expect(mocked.communities.createEvent).not.toHaveBeenCalled();
  });

  it("shows the server's reason when scheduling is refused", async () => {
    mocked.communities.createEvent.mockRejectedValue(
      new ApiRequestError("FORBIDDEN", "Unauthorized: you must be a moderator with post management permission.", 403)
    );
    await wrap(<ScheduleEventScreen />);
    await fireEvent.changeText(screen.getByLabelText("Title"), "Study night");
    await fireEvent.press(screen.getByRole("button", { name: "Schedule event" }));
    expect(await screen.findByText("Unauthorized: you must be a moderator with post management permission.")).toBeOnTheScreen();
  });
});
