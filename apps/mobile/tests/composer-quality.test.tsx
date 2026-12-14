import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { QueryClient } from "@tanstack/react-query";
import { themeColors } from "@aresocial/shared/design";
import ComposeScreen from "@/app/(app)/compose";
import { PostOptions } from "@/components/post/post-options";
import { api } from "@/lib/api";
import { pickPhotos, uploader } from "@/lib/uploads";
import { TestProviders, testQueryClient } from "./providers";
import { makePost } from "./fixtures";

/**
 * The final pass on #180: the composer, the editor and the post options in
 * both themes, and every control named for screen readers.
 */

const mockParams: { community?: string; edit?: string } = {};
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  usePathname: () => "/",
}));
jest.mock("@/lib/api", () => ({
  api: {
    me: { communities: jest.fn() },
    posts: { get: jest.fn(), create: jest.fn(), edit: jest.fn(), delete: jest.fn() },
    linkPreviews: { request: jest.fn(), get: jest.fn() },
  },
}));
jest.mock("@/lib/uploads", () => ({ uploader: { upload: jest.fn() }, pickPhotos: jest.fn() }));
const mockSession = { status: "signed-in", user: { id: "u-ada", username: "ada", image: null } };
jest.mock("@/providers/session", () => ({ useSession: () => mockSession }));

const own = makePost({
  id: "p1",
  authorId: "u-ada",
  communityName: "art",
  media: { kind: "photos", photos: [{ id: "m1", url: "https://cdn/m1.jpg", alt: null, caption: null, width: 800, height: 600 }] },
});

let client: QueryClient;
beforeEach(() => {
  jest.clearAllMocks();
  client = testQueryClient();
  delete mockParams.edit;
  mockParams.community = "study";
  jest.mocked(api.me.communities).mockResolvedValue([{ id: "c-study", name: "study" }]);
  jest.mocked(api.posts.get).mockResolvedValue(own);
  jest.mocked(pickPhotos).mockResolvedValue({ files: [{ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg", size: 1000 }] });
  // Uploads stay in progress during a test, then finish so nothing is left running.
  jest.mocked(uploader.upload).mockImplementation(() => new Promise((resolve) => pending.push(() => resolve({ mediaId: "m", url: null }))));
});
const pending: (() => void)[] = [];
afterEach(async () => {
  await act(async () => pending.splice(0).forEach((finish) => finish()));
});

type ReactTestInstance = ReturnType<typeof screen.getByRole>;

/** What a screen reader would say for a control: its label, or the text inside it. */
function spokenName(el: ReactTestInstance): string {
  const label = el.props.accessibilityLabel ?? el.props["aria-label"];
  if (typeof label === "string" && label.trim()) return label;
  return within(el)
    .queryAllByText(/.+/)
    .map((t) => String(t.props.children))
    .join(" ")
    .trim();
}
/** Every button on screen, with nothing silent. */
function expectEveryButtonNamed() {
  const buttons = screen.getAllByRole("button");
  const silent = buttons.filter((b) => !spokenName(b));
  expect(silent.map((b) => b.props.testID ?? b.type)).toEqual([]);
  return buttons;
}

describe.each(["light", "dark"] as const)("in the %s theme", (scheme) => {
  const colors = themeColors(scheme);
  const wrap = (ui: React.ReactElement) =>
    render(
      <TestProviders client={client} scheme={scheme}>
        {ui}
      </TestProviders>
    );

  it("the composer uses the theme's colours and names every control", async () => {
    await wrap(<ComposeScreen />);
    const title = await screen.findByLabelText("Post title");
    expect(title.props.placeholderTextColor).toBe(colors["fg-subtle"]);
    expect(screen.getAllByTestId("editor-text")[0].props.placeholderTextColor).toBe(colors["fg-subtle"]);

    // With photos uploading and the caption tools showing, too.
    await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Choose from library" })));
    await waitFor(() => expect(screen.getByLabelText("Photo 1: uploading, 0%")).toBeTruthy());

    const buttons = expectEveryButtonNamed();
    // Toolbar toggles say whether they're on, for screen readers.
    for (const name of ["Bold", "Italic", "Link embed", "Photo"]) {
      const tool = buttons.find((b) => spokenName(b) === name)!;
      expect(typeof tool.props.accessibilityState?.selected).toBe("boolean");
    }
    expect(screen.getByRole("button", { name: "Photo" }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it("the edit screen names every control", async () => {
    mockParams.edit = "p1";
    await wrap(<ComposeScreen />);
    expect(await screen.findByText("Edit post")).toBeTruthy();
    expectEveryButtonNamed();
  });

  it("the post options name every control", async () => {
    await wrap(<PostOptions post={own} />);
    await fireEvent.press(screen.getByRole("button", { name: "Post options" }));
    expect(screen.getByRole("button", { name: "Edit post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete post" })).toBeTruthy();
    expectEveryButtonNamed();
  });
});
