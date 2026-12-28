import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { HOME_FEED_TABS } from "@aresocial/shared/home-feed";
import { HOME_FEED_SORTS, type HomeFeedSort } from "@aresocial/shared/validations/api";
import Home from "@/app/(app)/(tabs)/index";
import { postKeys } from "@/hooks/use-posts";
import { api } from "@/lib/api";
import { pull } from "./app-state";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** The home tab's Latest, Top and Events (#420), each its own feed. */

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/api", () => ({ api: { feed: jest.fn() } }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-out", notice: null, dismissNotice: jest.fn() }) }));
jest.mock("@/components/layout/top-bar", () => ({ TopBar: () => null }));
jest.mock("@/components/auth/two-factor-prompt", () => ({ TwoFactorHomePrompt: () => null }));
jest.mock("@/components/composer/compose-prompt", () => ({ ComposePrompt: () => null }));
const feed = jest.mocked(api.feed);

let client: QueryClient;
const show = () =>
  render(
    <TestProviders client={client}>
      <Home />
    </TestProviders>
  );
const tab = (sort: HomeFeedSort) => screen.getByRole("tab", { name: HOME_FEED_TABS[sort].label });
const asked = () => feed.mock.calls.map(([sort]) => sort);

beforeEach(() => {
  feed.mockReset();
  client = testQueryClient();
});

it("opens on Latest and loads a tab when it's picked", async () => {
  feed.mockImplementation(async (sort) => ({ items: [makePost({ id: `p-${sort}`, title: `From ${sort}` })], nextCursor: null }));
  await show();
  expect(await screen.findByText("From new")).toBeOnTheScreen();
  expect(tab("new")).toBeSelected();
  expect(asked()).toEqual(["new"]);

  await fireEvent.press(tab("events"));
  expect(await screen.findByText("From events")).toBeOnTheScreen();
  expect(tab("events")).toBeSelected();
  expect(screen.queryByText("From new")).toBeNull();
  expect(asked()).toEqual(["new", "events"]);
});

it("refreshes only the tab you're on, and a new post reaches all of them", async () => {
  feed.mockResolvedValue({ items: [makePost({ id: "a", title: "A post" })], nextCursor: null });
  await show();
  await screen.findByText("A post");
  await fireEvent.press(tab("top"));
  await screen.findByText("A post");
  feed.mockClear();

  await pull();
  await waitFor(() => expect(asked()).toEqual(["top"]));

  // What posting does.
  await act(async () => void (await client.invalidateQueries({ queryKey: postKeys.feed, refetchType: "none" })));
  expect(client.getQueryState(postKeys.homeFeed("new"))?.isInvalidated).toBe(true);
  expect(client.getQueryState(postKeys.homeFeed("top"))?.isInvalidated).toBe(true);
});

it.each(HOME_FEED_SORTS)("says what an empty %s is for", async (sort) => {
  feed.mockResolvedValue({ items: [], nextCursor: null });
  await show();
  await fireEvent.press(tab(sort));
  expect(await screen.findByText(HOME_FEED_TABS[sort].empty.title)).toBeOnTheScreen();
  expect(screen.getByText(HOME_FEED_TABS[sort].empty.description)).toBeOnTheScreen();
});
