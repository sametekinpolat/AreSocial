import { AccessibilityInfo } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { skipToken, useQuery, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ApiRequestError } from "@aresocial/shared/client";
import type { CommunityResponse, Page } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import { EventTicket } from "@/components/post/event-ticket";
import { PostCard } from "@/components/post/post-card";
import { communityKeys, postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { addHours, eventWindow, parseTime, timeProblem } from "@/lib/events";
import { useSession } from "@/providers/session";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { events: { rsvp: jest.fn() }, posts: { vote: jest.fn() } } }));
jest.mock("@/providers/session", () => ({ useSession: jest.fn(() => ({ status: "signed-in" })) }));
const rsvp = jest.mocked(api.events.rsvp);

describe("event times", () => {
  it("reads typed times", () => {
    expect(parseTime("18:00")).toBe("18:00");
    expect(parseTime("9:05")).toBe("09:05");
    expect(parseTime("0930")).toBe("09:30");
    expect(parseTime("7")).toBe("07:00");
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("soon")).toBeNull();
  });

  it("rolls an end at or before the start to the next day", () => {
    const same = eventWindow("2027-03-10", "18:00", "20:00");
    expect(same.endsNextDay).toBe(false);
    expect(same.end!.getTime() - same.start!.getTime()).toBe(2 * 3_600_000);

    const late = eventWindow("2027-03-10", "22:00", "01:00");
    expect(late.endsNextDay).toBe(true);
    expect(late.end!.getTime() - late.start!.getTime()).toBe(3 * 3_600_000);
    expect(addHours("23:30", 2)).toBe("01:30");
  });

  it("explains missing or past times in the web form's words", () => {
    const { start, end } = eventWindow("2027-03-10", "18:00", "nope");
    expect(timeProblem(start, end, 0)).toBe("Pick a date, start and end time.");
    const w = eventWindow("2027-03-10", "18:00", "19:00");
    expect(timeProblem(w.start, w.end, w.start!.getTime() + 1)).toBe("The event has to start in the future.");
    expect(timeProblem(w.start, w.end, w.start!.getTime() - 1)).toBeNull();
  });

  it("reads typed times as Istanbul time, whatever the phone's zone (#360)", () => {
    const { start, end } = eventWindow("2027-01-15", "18:00", "00:30");
    expect(start!.toISOString()).toBe("2027-01-15T15:00:00.000Z");
    expect(end!.toISOString()).toBe("2027-01-15T21:30:00.000Z");
  });
});

describe("the ticket's times (#360)", () => {
  /** The phone's zone, as minutes behind UTC. */
  const phoneAt = (offset: number) => jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(offset);
  afterEach(() => jest.restoreAllMocks());

  const renderTicket = () =>
    render(
      <TestProviders client={testQueryClient()}>
        <EventTicket startTime="2100-01-14T22:00:00.000Z" endTime="2100-01-15T00:00:00.000Z" participantCount={4} />
      </TestProviders>
    );

  it("are Istanbul time, with no note on a phone in the same zone", async () => {
    phoneAt(-180);
    await renderTicket();
    // Just after midnight in Istanbul, still the 14th in UTC.
    for (const text of ["Friday", "01:00 – 03:00"]) expect(screen.getByText(text)).toBeOnTheScreen();
    // Screen readers get the date from the label (#429).
    for (const text of ["Jan", "15"]) expect(screen.getByText(text, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText("Istanbul time")).toBeNull();
    expect(screen.getByLabelText("Event on Friday 15 Jan, 01:00 to 03:00, 4 going")).toBeOnTheScreen();
  });

  it("say so on a phone in another zone", async () => {
    phoneAt(300);
    await renderTicket();
    expect(screen.getByText("01:00 – 03:00")).toBeOnTheScreen();
    expect(screen.getByText("Istanbul time")).toBeOnTheScreen();
    expect(screen.getByLabelText("Event on Friday 15 Jan, 01:00 to 03:00 Istanbul time, 4 going")).toBeOnTheScreen();
  });
});

describe("RSVP on an event post", () => {
  let client: QueryClient;
  const start = new Date(Date.now() + 86_400_000).toISOString();
  const end = new Date(Date.now() + 90_000_000).toISOString();
  const post = makePost({
    id: "p1",
    event: { id: "e1", startTime: start, endTime: end, participantCount: 4, isParticipating: false },
  });

  function CachedCard() {
    const { data } = useQuery<FeedPostData>({ queryKey: postKeys.post("p1"), queryFn: skipToken });
    return data ? <PostCard post={data} context="detail" /> : null;
  }

  const community = {
    community: { name: "cs_students" },
    events: [{ id: "e1", participantCount: 4, isParticipating: false }],
  } as unknown as CommunityResponse;

  beforeEach(() => {
    client = testQueryClient();
    client.setQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed, { pages: [{ items: [post], nextCursor: null }], pageParams: [undefined] });
    client.setQueryData(postKeys.post("p1"), post);
    client.setQueryData(communityKeys.detail("cs_students"), community);
    rsvp.mockReset();
    jest.mocked(router.push).mockClear();
    jest.mocked(useSession).mockReturnValue({ status: "signed-in" } as ReturnType<typeof useSession>);
  });

  const renderCard = () =>
    render(
      <TestProviders client={client}>
        <CachedCard />
      </TestProviders>
    );

  const copies = () => [
    client.getQueryData<InfiniteData<Page<FeedPostData>>>(postKeys.feed)!.pages[0].items[0].event,
    client.getQueryData<FeedPostData>(postKeys.post("p1"))!.event,
    client.getQueryData<CommunityResponse>(communityKeys.detail("cs_students"))!.events[0],
  ];

  it("shows going at once everywhere, then keeps the server's count", async () => {
    let finish!: (state: { going: boolean; participantCount: number }) => void;
    rsvp.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderCard();

    await fireEvent.press(screen.getByRole("button", { name: "RSVP" }));
    expect(rsvp).toHaveBeenCalledWith("e1", true);
    for (const copy of copies()) expect(copy).toMatchObject({ isParticipating: true, participantCount: 5 });

    finish({ going: true, participantCount: 7 });
    await waitFor(() => expect(copies()[1]).toMatchObject({ participantCount: 7 }));
    expect(await screen.findByText("You're going! 🎉")).toBeOnTheScreen();
    // Said by the toast alone (#447).
    expect(jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mock.calls.filter(([said]) => said === "You're going! 🎉")).toHaveLength(1);
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    expect(screen.getByText("7 going")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Going. Tap to cancel your RSVP" })).toBeOnTheScreen();
  });

  it("puts it back and says why when it fails", async () => {
    rsvp.mockRejectedValue(new ApiRequestError("CONFLICT", "This event has already ended.", 409));
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "RSVP" }));
    expect(await screen.findByText("This event has already ended.")).toBeOnTheScreen();
    for (const copy of copies()) expect(copy).toMatchObject({ isParticipating: false, participantCount: 4 });
  });

  it("loads the community again when the event ended or is gone, not when the connection failed (#482)", async () => {
    const stale = () => client.getQueryState(communityKeys.detail("cs_students"))!.isInvalidated;
    await renderCard();
    for (const [error, expected] of [
      [new ApiRequestError("NETWORK", "", 0), false],
      [new ApiRequestError("NOT_FOUND", "This event doesn't exist.", 404), true],
    ] as const) {
      rsvp.mockRejectedValueOnce(error);
      await fireEvent.press(screen.getByRole("button", { name: "RSVP" }));
      await waitFor(() => expect(copies()[1]).toMatchObject({ isParticipating: false, participantCount: 4 }));
      expect(stale()).toBe(expected);
    }
  });

  it("asks guests to log in instead", async () => {
    jest.mocked(useSession).mockReturnValue({ status: "signed-out" } as ReturnType<typeof useSession>);
    await renderCard();
    await fireEvent.press(screen.getByRole("button", { name: "RSVP" }));
    expect(router.push).toHaveBeenCalledWith("/login");
    expect(rsvp).not.toHaveBeenCalled();
  });

  it("shows Ended and no RSVP once the event is over", async () => {
    client.setQueryData(postKeys.post("p1"), {
      ...post,
      event: { ...post.event!, startTime: "2026-01-01T10:00:00.000Z", endTime: "2026-01-01T12:00:00.000Z" },
    });
    await renderCard();
    expect(screen.getByText("Ended")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "RSVP" })).toBeNull();
  });
});
