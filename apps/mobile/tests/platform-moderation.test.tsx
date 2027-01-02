import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { PlatformReport, PlatformReportsResponse, ReportedMessageContext } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { TAKE_OVER_HINT } from "@aresocial/shared/moderation";
import PlatformModerationScreen from "@/app/(app)/moderation/index";
import { api } from "@/lib/api";
import { TestProviders, testQueryClient } from "./providers";

/** Site-wide reports in the app (#464): the web's /moderation queue. */

jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    platformModeration: { reports: jest.fn(), decide: jest.fn(), openMessages: jest.fn() },
    communities: { moderation: { hiddenPhotos: jest.fn() } },
    me: { twoFactor: { get: jest.fn() } },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const mod = jest.mocked(api.platformModeration);
let client: QueryClient;
const show = () => render(<TestProviders client={client}><PlatformModerationScreen /></TestProviders>);
const button = (name: string | RegExp) => screen.getByRole("button", { name });

const base: PlatformReport = {
  id: "r1",
  status: "DISMISSED",
  platformStatus: "PENDING",
  category: "HARASSMENT",
  categoryDetail: "ME",
  aboutModerator: false,
  aboutYou: false,
  customReason: null,
  createdAt: "2026-12-16T10:00:00Z",
  reporter: { id: "u-ali", username: "ali" },
  reportedUser: { id: "u-maya", username: "maya" },
  community: { name: "chess" },
  communityDeleted: false,
  post: null,
  comment: null,
  message: null,
  rule: null,
};
const post: NonNullable<PlatformReport["post"]> = {
  id: "p1", title: "Exam tips", isDeleted: false, isEvent: false, removalLevel: null, community: { name: "chess" }, body: null, linkUrl: null, photoCount: 0,
};
const aboutMessage: PlatformReport = {
  ...base,
  status: "PENDING",
  community: null,
  message: { id: "m2", createdAt: "2026-12-16T09:00:00Z", deletedAt: "2026-12-16T09:30:00Z", removedAt: null },
};
const page = (items: PlatformReport[], extra: Partial<PlatformReportsResponse> = {}): PlatformReportsResponse => ({
  items,
  nextCursor: null,
  counts: { PENDING: items.length, RESOLVED: 0, DISMISSED: 0, aboutYou: 0 },
  ...extra,
});
/** The queue has these reports until one is decided. */
const queue = (...items: PlatformReport[]) => mod.reports.mockImplementation(async ({ status }) => page(status === "PENDING" ? items : []));

const context: ReportedMessageContext = {
  reportId: "r1",
  messageId: "m2",
  participants: [
    { id: "u-maya", username: "maya", handle: "maya", name: null, image: null, deleted: false, badge: null },
    { id: "u-ali", username: "ali", handle: "ali", name: null, image: null, deleted: false, badge: null },
  ],
  messages: [
    { id: "m1", conversationId: "c1", senderId: "u-ali", body: "Hi", state: "visible", createdAt: "2026-12-16T08:59:00Z", text: "Hi" },
    { id: "m2", conversationId: "c1", senderId: "u-maya", body: null, state: "deleted", createdAt: "2026-12-16T09:00:00Z", text: "I will find you" },
    { id: "m3", conversationId: "c1", senderId: "u-maya", body: null, state: "deleted", createdAt: "2026-12-16T09:01:00Z", text: null },
  ] as ReportedMessageContext["messages"],
};

beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  mockSession.status = "signed-in";
  mod.decide.mockResolvedValue({ message: "Saved." });
  mod.openMessages.mockResolvedValue(context);
  jest.mocked(api.me.twoFactor.get).mockResolvedValue({ required: false } as never);
});

describe("the queue", () => {
  it("shows what was reported and what the community decided, and dismisses it", async () => {
    queue({ ...base, aboutModerator: true, post });
    await show();
    expect(await screen.findByText("Exam tips")).toBeOnTheScreen();
    expect(screen.getByText("c/chess: dismissed")).toBeOnTheScreen();
    expect(screen.getByText("About a moderator")).toBeOnTheScreen();
    queue();
    await fireEvent.press(button("Dismiss"));
    expect(mod.decide).toHaveBeenCalledWith("r1", { decision: "dismiss" });
    expect(await screen.findByText("All caught up")).toBeOnTheScreen();
  });

  it("resolves a report about a profile, which has nothing to remove, and opens the profile", async () => {
    queue({ ...base, community: null });
    await show();
    await fireEvent.press(await screen.findByRole("link", { name: "u/maya" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/u/[username]", params: { username: "maya" } });
    expect(screen.getByText("No community")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    await fireEvent.press(button("Resolve"));
    expect(mod.decide).toHaveBeenCalledWith("r1", { decision: "resolve" });
  });

  it("shows in the sheet why a removal failed, and keeps the reason (#491)", async () => {
    queue({ ...base, post });
    mod.decide.mockRejectedValueOnce(new ApiRequestError("RATE_LIMITED", "No connection.", 429));
    await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Threat");
    await fireEvent.press(button("Remove post"));
    expect(await screen.findAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByLabelText("Reason")).toHaveProp("value", "Threat");
  });

  it("removes only with a reason", async () => {
    queue({ ...base, post });
    await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
    expect(button("Remove post")).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Reason"), "  Threat ");
    await fireEvent.press(button("Remove post"));
    expect(mod.decide).toHaveBeenCalledWith("r1", { decision: "remove", reason: "Threat" });
    await waitFor(() => expect(screen.queryByLabelText("Reason")).toBeNull());
  });

  it("offers to keep removed what the community removed, and nothing for what the team or the author did", async () => {
    queue({ ...base, post: { ...post, isDeleted: true, removalLevel: "COMMUNITY" } });
    const { unmount } = await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Keep removed" }));
    expect(screen.getByText(TAKE_OVER_HINT)).toBeOnTheScreen();
    await unmount();

    client = testQueryClient();
    queue({ ...base, post: { ...post, isDeleted: true, removalLevel: "PLATFORM" } }, { ...base, id: "r2", post: { ...post, isDeleted: true } });
    await show();
    expect(await screen.findAllByText("Removed")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /^(Remove|Keep removed)$/ })).toBeNull();
  });

  it("has no actions and no reporter for a report about you", async () => {
    queue({ ...base, post, aboutYou: true, reporter: null });
    await show();
    expect(await screen.findByText("About you · handled by others")).toBeOnTheScreen();
    expect(screen.getByText(/reporter hidden/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^(Remove|Resolve|Dismiss)$/ })).toBeNull();
  });

  it("drops a report that someone else handled first", async () => {
    queue({ ...base, post });
    mod.decide.mockRejectedValue(new ApiRequestError("CONFLICT", "This report has already been reviewed.", 409));
    await show();
    await screen.findByText("Exam tips");
    queue();
    await fireEvent.press(button("Resolve"));
    expect(await screen.findByText("This report has already been reviewed.")).toBeOnTheScreen();
    expect(await screen.findByText("All caught up")).toBeOnTheScreen();
  });

  it("loads another status and further pages", async () => {
    const more = { ...base, id: "r2", post: { ...post, title: "Second page" } };
    mod.reports.mockImplementation(async ({ status, cursor }) =>
      status === "PENDING" ? page([]) : cursor ? page([more]) : page([{ ...base, post, platformStatus: "RESOLVED" }], { nextCursor: "next" })
    );
    await show();
    await screen.findByText("All caught up");
    await fireEvent.press(screen.getByText(/^Resolved/));
    await fireEvent.press(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Second page")).toBeOnTheScreen();
    expect(mod.reports).toHaveBeenLastCalledWith({ status: "RESOLVED", cursor: "next" });
  });

  it("shows a deleted community's post here, with its photos, and opens its mod tools", async () => {
    jest.mocked(api.communities.moderation.hiddenPhotos).mockResolvedValue({ items: [], withheld: 0 });
    queue({ ...base, communityDeleted: true, post: { ...post, body: "Meet me outside", linkUrl: "https://example.com", photoCount: 2 } });
    await show();
    expect(await screen.findByText("Meet me outside\n\nhttps://example.com")).toBeOnTheScreen();
    expect(screen.getByText("Community deleted")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Exam tips" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/moderation/[name]", params: { name: "chess" } });
    expect(api.communities.moderation.hiddenPhotos).not.toHaveBeenCalled();
    await fireEvent.press(button("View 2 photos"));
    await waitFor(() => expect(api.communities.moderation.hiddenPhotos).toHaveBeenCalledWith("chess", "p1"));
  });
});

describe("reported messages", () => {
  const cached = () => JSON.stringify([client.getQueryCache().getAll().map((q) => q.state), client.getMutationCache().getAll().map((m) => m.state)]);

  it("open only on request, once for each press, and leave nothing behind", async () => {
    queue(aboutMessage);
    await show();
    expect(await screen.findByText("Deleted by sender")).toBeOnTheScreen();
    expect(mod.openMessages).not.toHaveBeenCalled();

    await fireEvent.press(button("Open messages"));
    expect(await screen.findByText("I will find you")).toBeOnTheScreen();
    expect(screen.getByText(/Opening this is logged/)).toBeOnTheScreen();
    expect(screen.getByText("Text no longer kept.")).toBeOnTheScreen();
    expect(screen.getAllByText("Reported")).toHaveLength(1);
    expect(mod.openMessages.mock.calls).toEqual([["r1"]]);

    await fireEvent.press(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    await waitFor(() => expect(screen.queryByText("I will find you")).toBeNull());
    await waitFor(() => expect(cached()).not.toContain("I will find you"));
    expect(mod.openMessages).toHaveBeenCalledTimes(1);
  });

  it("don't try again by themselves when they can't be opened", async () => {
    queue(aboutMessage);
    mod.openMessages.mockRejectedValue(new ApiRequestError("NETWORK", "No connection.", 0));
    await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Open messages" }));
    expect(await screen.findByText(/Check your connection/)).toBeOnTheScreen();
    expect(mod.openMessages).toHaveBeenCalledTimes(1);
  });

  it("can be removed, also after their sender deleted them", async () => {
    queue(aboutMessage);
    await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Remove" }));
    expect(button("Remove message")).toBeDisabled();
  });
});

describe("who can open it", () => {
  const refuse = () => mod.reports.mockRejectedValue(new ApiRequestError("FORBIDDEN", "Only global moderators can see this.", 403));

  it("asks a global moderator without an authenticator app to set one up", async () => {
    refuse();
    jest.mocked(api.me.twoFactor.get).mockResolvedValue({ required: true } as never);
    await show();
    expect(await screen.findByText("Set up two-factor authentication")).toBeOnTheScreen();
  });

  it("tells everyone else it isn't for them", async () => {
    refuse();
    await show();
    expect(await screen.findByText("Only global moderators can open this")).toBeOnTheScreen();
    expect(screen.queryByText("Site-wide reports")).toBeNull();
  });

  it("offers to try again when the reports don't load", async () => {
    mod.reports.mockRejectedValue(new ApiRequestError("NETWORK", "No connection.", 0));
    await show();
    const retry = await screen.findByRole("button", { name: "Try again" });
    queue({ ...base, post });
    await fireEvent.press(retry);
    expect(await screen.findByText("Exam tips")).toBeOnTheScreen();
  });
});
