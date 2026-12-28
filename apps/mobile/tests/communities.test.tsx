import { AccessibilityInfo } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import type { CommunitiesResponse, CommunityListItem, CommunityResponse } from "@aresocial/shared/api";
import { CommunityCard } from "@/components/community/community-card";
import { directoryKey, setCachedMembership } from "@/hooks/use-communities";
import { communityKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { searchRows, visibleCommunities } from "@/lib/communities";
import { useSession } from "@/providers/session";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { communities: { setMembership: jest.fn() } } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn(() => ({ status: "signed-in" })) }));
const setMembership = jest.mocked(api.communities.setMembership);

function makeCommunity(overrides: Partial<CommunityListItem> = {}): CommunityListItem {
  return {
    id: "c1",
    name: "cs_students",
    description: "Computer science",
    isNsfw: false,
    isClosed: false,
    memberCount: 10,
    postCount: 3,
    createdAt: "2026-11-01T10:00:00.000Z",
    isMember: false,
    isOwner: false,
    ...overrides,
  };
}

describe("visibleCommunities", () => {
  const big = makeCommunity({ id: "big", name: "big", memberCount: 50, createdAt: "2026-01-01T00:00:00.000Z" });
  const fresh = makeCommunity({ id: "fresh", name: "fresh", memberCount: 2, createdAt: "2026-12-01T00:00:00.000Z", isMember: true });
  const chess = makeCommunity({ id: "chess", name: "chess", description: "Weekly Blitz", memberCount: 9 });

  it("sorts popular by members and new by creation, and filters joined", () => {
    expect(visibleCommunities([fresh, chess, big], "popular").map((c) => c.id)).toEqual(["big", "chess", "fresh"]);
    expect(visibleCommunities([big, chess, fresh], "new")[0].id).toBe("fresh");
    expect(visibleCommunities([big, chess, fresh], "joined").map((c) => c.id)).toEqual(["fresh"]);
  });
});

describe("searchRows", () => {
  const mine = makeCommunity({ id: "mine", isMember: true });
  const other = makeCommunity({ id: "other" });

  it("keeps the server's order, and puts yours first on Joined", () => {
    expect(searchRows([other, mine], "popular")).toEqual([other, mine]);
    expect(searchRows([other, mine], "joined")).toEqual(["Your communities", mine, "Other communities", other]);
    expect(searchRows([other], "joined")).toEqual(["Other communities", other]);
    expect(searchRows([], "joined")).toEqual([]);
  });
});

describe("joining from a community card", () => {
  let client: QueryClient;
  const community = makeCommunity();
  const detail = {
    community: { id: "c1", name: "cs_students", memberCount: 10 },
    viewer: { isMember: false },
    events: [],
  } as unknown as CommunityResponse;

  beforeEach(() => {
    client = testQueryClient();
    client.setQueryData<CommunitiesResponse>(directoryKey, { communities: [community], nextCursor: null });
    client.setQueryData(communityKeys.detail("cs_students"), detail);
    setMembership.mockReset();
    jest.mocked(router.push).mockClear();
    jest.mocked(useSession).mockReturnValue({ status: "signed-in" } as ReturnType<typeof useSession>);
  });

  const renderCard = (c = community) =>
    render(
      <TestProviders client={client}>
        <CommunityCard community={c} />
      </TestProviders>
    );

  it("joins at once in every cached copy, then keeps the server's count", async () => {
    let finish!: (state: { isMember: boolean; memberCount: number }) => void;
    setMembership.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderCard();

    await fireEvent.press(screen.getByRole("button", { name: "Join c/cs_students" }));
    expect(setMembership).toHaveBeenCalledWith("cs_students", true);
    expect(client.getQueryData<CommunitiesResponse>(directoryKey)!.communities[0]).toMatchObject({ isMember: true, memberCount: 11 });
    expect(client.getQueryData<CommunityResponse>(communityKeys.detail("cs_students"))).toMatchObject({
      viewer: { isMember: true },
      community: { memberCount: 11 },
    });

    finish({ isMember: true, memberCount: 14 });
    await waitFor(() => expect(client.getQueryData<CommunitiesResponse>(directoryKey)!.communities[0].memberCount).toBe(14));
    expect(await screen.findByText("Joined c/cs_students")).toBeOnTheScreen();
    // Said by the toast alone (#447).
    expect(jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mock.calls.filter(([said]) => said === "Joined c/cs_students")).toHaveLength(1);
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it("changes search results too (#421)", async () => {
    const key = [...directoryKey, "search", "cs"];
    client.setQueryData<CommunitiesResponse>(key, { communities: [community], nextCursor: null });
    setMembership.mockResolvedValue({ isMember: true, memberCount: 11 });
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Join c/cs_students" }));
    expect(client.getQueryData<CommunitiesResponse>(key)!.communities[0]).toMatchObject({ isMember: true, memberCount: 11 });
  });

  it("puts it back and says why when joining fails", async () => {
    setMembership.mockRejectedValue(new ApiRequestError("NETWORK", "offline", 0));
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Join c/cs_students" }));
    expect(await screen.findByText("Can't reach AreSocial. Check your connection and try again.")).toBeOnTheScreen();
    expect(client.getQueryData<CommunitiesResponse>(directoryKey)!.communities[0]).toMatchObject({ isMember: false, memberCount: 10 });
  });

  it("asks guests to log in instead", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "Join c/cs_students" }));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(setMembership).not.toHaveBeenCalled();
  });

  it("shows Joined instead of a Join button to members", async () => {
    await renderCard(makeCommunity({ isMember: true }));
    expect(screen.getByText("Joined")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Join c/cs_students" })).toBeNull();
  });

  it("shows Owner to the owner", async () => {
    await renderCard(makeCommunity({ isMember: true, isOwner: true }));
    expect(screen.getByText("Owner")).toBeOnTheScreen();
  });

  it("opens the community when the card is tapped", async () => {
    await renderCard();
    await fireEvent.press(screen.getByRole("link", { name: "c/cs_students" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "cs_students" } });
  });

  it("matches cached communities whatever the case of the name", () => {
    setCachedMembership(client, "CS_Students", { isMember: true, memberCount: 3 });
    expect(client.getQueryData<CommunitiesResponse>(directoryKey)!.communities[0]).toMatchObject({ isMember: true, memberCount: 3 });
  });
});
