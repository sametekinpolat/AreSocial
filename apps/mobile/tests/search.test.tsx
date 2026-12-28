import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { SearchResponse, SearchSuggestionsResponse } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import SearchScreen from "@/app/(app)/search";
import { SearchOverlay } from "@/components/search/search-overlay";
import { api } from "@/lib/api";
import { withRecent } from "@/lib/recent-searches";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** Search in the app (#268): the panel that drops from the top bar, and the results screen. */

const mockParams: Record<string, string | undefined> = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setParams: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    search: { run: jest.fn(), suggestions: jest.fn() },
    posts: { vote: jest.fn() },
    communities: { setMembership: jest.fn() },
  },
}));
const mockSession = { status: "signed-in", user: { id: "u-me", username: "me", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

let client: QueryClient;
const secureStore = () => (jest.requireMock("expo-secure-store") as { __store: Map<string, string> }).__store;
const wrap = (ui: React.ReactElement) => render(<TestProviders client={client}>{ui}</TestProviders>);
const search = jest.mocked(api.search);
/** The results list renders after the query and the recent-search read settle. */
const SLOW = { timeout: 5000 };

const SUGGESTIONS: SearchSuggestionsResponse = {
  communities: [{ name: "cs_students", isNsfw: false, memberCount: 120 }],
  users: [{ username: "ada", name: "Ada L.", image: null }],
  posts: [{ id: "p1", title: [{ text: "Exam ", match: false }, { text: "tips", match: true }], communityName: "cs_students" }],
};

const COUNTS = { posts: 1, comments: 2, communities: 0, users: 0 };
function results(overrides: Partial<SearchResponse> = {}): SearchResponse {
  return {
    query: "tips",
    sort: "relevance",
    counts: COUNTS,
    community: null,
    operators: [],
    type: "posts",
    items: [{ ...makePost({ id: "p1", title: "Exam tips" }), highlight: { title: [{ text: "Exam tips", match: false }], snippet: null } }],
    total: 1,
    page: 1,
    pageCount: 1,
    ...overrides,
  } as SearchResponse;
}

beforeEach(() => {
  // Recent searches live in (mocked) secure storage, which outlives a test.
  secureStore().clear();
  jest.useRealTimers();
  jest.clearAllMocks();
  client = testQueryClient();
  for (const key of Object.keys(mockParams)) delete mockParams[key];
  search.suggestions.mockResolvedValue(SUGGESTIONS);
  search.run.mockResolvedValue(results());
});

describe("search panel", () => {
  it("suggests communities, people and posts while typing, and opens one", async () => {
    const onClose = jest.fn();
    await wrap(<SearchOverlay open onClose={onClose} />);
    await fireEvent.changeText(screen.getByLabelText("Search"), "ti");
    expect(await screen.findByRole("button", { name: "c/cs_students" }, { timeout: 2000 })).toBeOnTheScreen();
    expect(search.suggestions).toHaveBeenCalledWith("ti", undefined);
    expect(screen.getByRole("button", { name: "u/ada" })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Exam tips" }));
    expect(onClose).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p1" } });
  });

  it("asks for two characters first, and opens all results on Enter", async () => {
    await wrap(<SearchOverlay open onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText("Search"), "t");
    expect(screen.getByText("Type at least 2 characters to search communities, people and posts.")).toBeOnTheScreen();
    expect(search.suggestions).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Search"), "  exam   tips ");
    await fireEvent(screen.getByLabelText("Search"), "submitEditing");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/search", params: { q: "exam tips" } });
  });

  it("offers searching inside the community whose page is open", async () => {
    await wrap(<SearchOverlay open onClose={jest.fn()} community="cs_students" />);
    await fireEvent.changeText(screen.getByLabelText("Search"), "tips");
    await fireEvent.press(screen.getByRole("button", { name: "Search in c/cs_students" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/search", params: { q: "tips", community: "cs_students" } });
    await waitFor(() => expect(search.suggestions).toHaveBeenCalledWith("tips", "cs_students"));
  });

  it("remembers searches on the device", async () => {
    await wrap(<SearchOverlay open onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText("Search"), "exam tips");
    await fireEvent(screen.getByLabelText("Search"), "submitEditing");
    await waitFor(() => expect(secureStore().get("aresocial.recent-searches")).toBe(JSON.stringify(["exam tips"])));
  });

  it("shows recent searches before typing, and forgets one", async () => {
    secureStore().set("aresocial.recent-searches", JSON.stringify(["exam tips", "club fair"]));
    await wrap(<SearchOverlay open onClose={jest.fn()} />);
    await fireEvent.press(await screen.findByRole("button", { name: "Search for club fair" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/search", params: { q: "club fair" } });
    await fireEvent.press(screen.getByRole("button", { name: "Remove exam tips from recent searches" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Search for exam tips" })).toBeNull());
  });

  it("keeps recent searches unique and short", () => {
    let list: string[] = [];
    for (const q of ["a1", "b2", "A1", "c3", "d4", "e5", "f6", "g7", "h8", "i9"]) list = withRecent(list, q);
    expect(list).toEqual(["i9", "h8", "g7", "f6", "e5", "d4", "c3", "A1"]);
  });
});

describe("search results", () => {
  it("shows posts with counts on every tab", async () => {
    mockParams.q = "tips";
    await wrap(<SearchScreen />);
    expect(await screen.findByText("Exam tips", {}, SLOW)).toBeOnTheScreen();
    expect(search.run).toHaveBeenCalledWith({ q: "tips", type: "posts", sort: "relevance", community: undefined, page: 1 });
    expect(screen.getByRole("tab", { name: "Comments 2" })).toBeOnTheScreen();
    expect(screen.getByText("1 result for “tips”")).toBeOnTheScreen();
  });

  it("shows 200+ where the server stopped counting (#389)", async () => {
    mockParams.q = "ka";
    search.run.mockResolvedValue(
      results({
        total: 200,
        counts: { posts: 200, comments: 200, communities: 0, users: 3 },
        more: { posts: true, comments: false, communities: false, users: false },
      } as Partial<SearchResponse>)
    );
    await wrap(<SearchScreen />);
    expect(await screen.findByText("200+ results for “ka”", {}, SLOW)).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Posts 200+" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Comments 200" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "People 3" })).toBeOnTheScreen();
  });

  it("switches tab and sort through the route params", async () => {
    mockParams.q = "tips";
    await wrap(<SearchScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Comments 2" }, SLOW));
    expect(router.setParams).toHaveBeenCalledWith(expect.objectContaining({ q: "tips", type: "comments" }));
    await fireEvent.press(screen.getByRole("button", { name: "New" }));
    expect(router.setParams).toHaveBeenCalledWith(expect.objectContaining({ sort: "new" }));
  });

  it("shows comment and people results", async () => {
    mockParams.q = "tips";
    mockParams.type = "comments";
    search.run.mockResolvedValue(
      results({
        type: "comments",
        items: [
          {
            id: "c1",
            snippet: [{ text: "Great ", match: false }, { text: "tips", match: true }],
            score: 3,
            createdAt: new Date().toISOString(),
            author: { username: "ada", image: null, badge: null },
            post: { id: "p1", title: "Exam tips", communityName: "cs_students" },
            href: "/communities/cs_students/comments/p1/exam-tips?comment=c1",
          },
        ],
      } as Partial<SearchResponse>)
    );
    await wrap(<SearchScreen />);
    expect(await screen.findByText("On “Exam tips”", {}, SLOW)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: "p1", comment: "c1" } });
  });

  it("explains when nothing matches", async () => {
    mockParams.q = "zzz";
    search.run.mockResolvedValue(results({ items: [], total: 0, counts: { posts: 0, comments: 0, communities: 0, users: 0 } } as Partial<SearchResponse>));
    await wrap(<SearchScreen />);
    expect(await screen.findByText("No posts match “zzz”", {}, SLOW)).toBeOnTheScreen();
  });

  it("asks for a longer query without searching", async () => {
    mockParams.q = "z";
    await wrap(<SearchScreen />);
    expect(screen.getByText("Search AreSocial")).toBeOnTheScreen();
    expect(search.run).not.toHaveBeenCalled();
  });

  it("shows the server's message when search fails", async () => {
    mockParams.q = "tips";
    search.run.mockRejectedValue(new ApiRequestError("RATE_LIMITED", "You're searching very fast.", 429));
    await wrap(<SearchScreen />);
    expect(await screen.findByText("You're searching very fast.", {}, SLOW)).toBeOnTheScreen();
  });

  it("loads the next page at the end of the list", async () => {
    mockParams.q = "tips";
    search.run.mockImplementation(async ({ page = 1 }) =>
      results({
        page,
        pageCount: 2,
        total: 2,
        items: [{ ...makePost({ id: `p${page}`, title: `Post ${page}` }), highlight: { title: [], snippet: null } }],
      } as Partial<SearchResponse>)
    );
    await wrap(<SearchScreen />);
    await screen.findByText("Post 1", {}, SLOW);
    await act(async () => fireEvent(screen.getByTestId("search-results"), "endReached"));
    expect(await screen.findByText("Post 2", {}, SLOW)).toBeOnTheScreen();
    await waitFor(() => expect(search.run).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
  });
});
