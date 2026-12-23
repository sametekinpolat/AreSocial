import { Alert, type AlertButton } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { CommunityResponse } from "@aresocial/shared/api";
import { PostOptions } from "@/components/post/post-options";
import { api } from "@/lib/api";
import { makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

/** Link preview moderation in the post options menu (#104). */

jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: {
    communities: { get: jest.fn(), moderation: { setLinkPreviewHidden: jest.fn(), removeLinkPreviewImage: jest.fn() } },
    reports: { options: jest.fn(), create: jest.fn() },
    me: { blocks: { list: jest.fn(), set: jest.fn() } },
    posts: { delete: jest.fn() },
  },
}));
jest.mock("@/providers/session", () => ({
  useSession: () => ({ status: "signed-in", user: { id: "u-me", username: "me", image: null } }),
}));

const mod = jest.mocked(api.communities.moderation);

function community(viewer: Partial<CommunityResponse["viewer"]>): CommunityResponse {
  return {
    community: { id: "c1", name: "cs_students", description: null, isNsfw: false, ownerId: "u-owner", memberCount: 3, rules: [], createdAt: "2026-01-01T00:00:00Z", isClosed: false, flairs: [], flairRequired: false },
    moderators: [],
    events: [],
    viewer: {
      isMember: true,
      canManageSettings: false,
      canManagePosts: true,
      canRestrictUsers: false,
      hasModerationAccess: true,
      isGlobalModerator: false,
      ...viewer,
    },
  };
}

beforeEach(() => jest.clearAllMocks());

describe("link preview rows in post options (#104)", () => {
  const linkPost = makePost({
    id: "p2",
    authorId: "u-maya",
    authorUsername: "maya",
    communityName: "cs_students",
    media: { kind: "link", url: "https://example.com/a", preview: { imageUrl: "https://media.test/a.webp", title: "A", siteName: "Example" } },
  });
  const openOptions = async (post: typeof linkPost) => {
    await render(
      <TestProviders client={testQueryClient()}>
        <PostOptions post={post} />
      </TestProviders>
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Post options" }));
  };

  it("hide a link post's preview, without offering to remove its image to community moderators (#104)", async () => {
    mod.setLinkPreviewHidden.mockResolvedValue({ message: "Link preview hidden." });
    jest.mocked(api.communities.get).mockResolvedValue(community({}));
    await openOptions(linkPost);
    const hide = await screen.findByRole("button", { name: "Hide link preview" });
    expect(screen.queryByRole("button", { name: "Remove preview image everywhere" })).toBeNull();
    await fireEvent.press(hide);
    await waitFor(() => expect(mod.setLinkPreviewHidden).toHaveBeenCalledWith("cs_students", "p2", true));
    expect(await screen.findByText("Link preview hidden.")).toBeOnTheScreen();
  });

  it("let global moderators remove a preview image everywhere after confirming (#104)", async () => {
    mod.removeLinkPreviewImage.mockResolvedValue({ message: "Preview image removed from every post with this link." });
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.mocked(api.communities.get).mockResolvedValue(community({ isGlobalModerator: true }));
    await openOptions(linkPost);
    await fireEvent.press(await screen.findByRole("button", { name: "Remove preview image everywhere" }));
    expect(alert).toHaveBeenCalledWith("Remove this preview image?", expect.stringContaining("every post with this link"), expect.any(Array));
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    await act(async () => buttons[1].onPress?.());
    await waitFor(() => expect(mod.removeLinkPreviewImage).toHaveBeenCalledWith("cs_students", "p2"));
    expect(await screen.findByText("Preview image removed from every post with this link.")).toBeOnTheScreen();
    alert.mockRestore();
  });

  it("offer Show link preview on a post whose preview a moderator hid (#104)", async () => {
    jest.mocked(api.communities.get).mockResolvedValue(community({ isGlobalModerator: true }));
    await openOptions(
      makePost({ id: "p3", authorId: "u-maya", communityName: "cs_students", media: { kind: "link", url: "https://example.com/a", preview: null, previewHiddenByModerator: true } })
    );
    expect(await screen.findByRole("button", { name: "Show link preview" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove preview image everywhere" })).toBeNull();
  });
});
