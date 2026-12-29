import { Platform } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import type { SavedCommentItem } from "@aresocial/shared/api";
import type { FeedPostData } from "@aresocial/shared/posts";
import SavedScreen from "@/app/(app)/saved";
import { CommentSummaryCard } from "@/components/comments/comment-summary-card";
import { PostCard } from "@/components/post/post-card";
import { api } from "@/lib/api";
import { LECTURER_BADGE, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";
import { accessibleParent, expectReachable } from "./reachable";

/** What VoiceOver and TalkBack can reach on the cards in lists (#429). */

jest.mock("expo-router", () => ({ router: { push: jest.fn() }, Stack: { Screen: () => null } }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/lib/api", () => ({
  api: { comments: { save: jest.fn() }, me: { saved: { posts: jest.fn(), comments: jest.fn() } } },
}));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "u-me" } }) }));

const wrap = (ui: React.ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);
const button = (name: string) => screen.getByRole("button", { name });
const link = (name: string) => screen.getByRole("link", { name });

const event = { id: "e1", startTime: "2100-01-15T10:00:00.000Z", endTime: "2100-01-15T12:00:00.000Z", participantCount: 7, isParticipating: false };
const photo = { id: "ph1", url: "https://cdn.example.com/1.jpg", alt: "A whiteboard", width: 800, height: 600 };
const linkMedia = (preview: object | null) => ({ kind: "link", url: "https://example.com/a", preview }) as FeedPostData["media"];

beforeEach(() => jest.mocked(router.push).mockClear());
afterEach(() => jest.restoreAllMocks());

describe.each(["ios", "android"] as const)("a post card in a list on %s", (os) => {
  beforeEach(() => void jest.replaceProperty(Platform, "OS", os));

  it.each(["feed", "community"] as const)("keeps every control reachable (%s)", async (context) => {
    await wrap(
      <PostCard post={makePost({ event, authorBadge: LECTURER_BADGE, flair: { id: "f1", name: "Exam", colorHex: "#FF4A47" } })} context={context} />
    );
    for (const name of ["Upvote", "Downvote", "Save post", "Share", "Post options", "RSVP", "Exam posts in c/cs_students", "Lecturer: Verified university staff"])
      expectReachable(button(name));
    expectReachable(link("u/maya"));
    if (context === "feed") expectReachable(link("c/cs_students"));
  });

  it("keeps photos, videos and links reachable", async () => {
    const show = async (media: FeedPostData["media"]) => (await wrap(<PostCard post={makePost({ media })} />)).unmount;

    let unmount = await show({ kind: "photos", photos: [photo] });
    await fireEvent(screen.getByLabelText("Photo"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
    expectReachable(screen.getByLabelText("A whiteboard. Opens full screen"));
    await unmount();

    unmount = await show({ kind: "video", video: { url: "https://cdn.example.com/v.mp4", posterUrl: null } } as FeedPostData["media"]);
    expectReachable(button("Play video"));
    await unmount();

    for (const preview of [null, { title: "A page", siteName: null, imageUrl: "https://cdn.example.com/p.jpg" }]) {
      unmount = await show(linkMedia(preview));
      expectReachable(link("Open link https://example.com/a"));
      await unmount();
    }
  });

  it("reads the community and the event's date once", async () => {
    await wrap(<PostCard post={makePost({ event })} />);
    expect(screen.getAllByRole("link", { name: /cs_students/ })).toHaveLength(1);
    expect(screen.queryByText("Jan")).toBeNull();
    expect(screen.getByText("Jan", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Event on Friday 15 Jan/)).toBeOnTheScreen();
  });

  it("reads the author once in a community, and still opens the profile from the photo", async () => {
    await wrap(<PostCard post={makePost()} context="community" />);
    expect(screen.queryByLabelText("maya")).toBeNull();
    await fireEvent.press(screen.getByLabelText("maya", { includeHiddenElements: true }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/u/[username]", params: { username: "maya" } });
  });

  it("says which post its options are for", async () => {
    await wrap(<PostCard post={makePost()} />);
    expect(button("Post options").props.accessibilityHint).toBe("Opens options for Study group tonight");
  });
});

describe("opening a post from a list", () => {
  const opened = { pathname: "/posts/[id]", params: { id: "p1" } };

  it("works from the title at once with VoiceOver", async () => {
    await wrap(<PostCard post={makePost({ id: "p1" })} />);
    const title = screen.getByRole("header", { name: "Study group tonight" });
    expect(title.props.accessibilityHint).toBe("Opens the post");
    expectReachable(title);
    await fireEvent(title, "accessibilityTap");
    expect(router.push).toHaveBeenCalledWith(opened);
  });

  it("works from the card with TalkBack, with no extra stop on the title", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await wrap(<PostCard post={makePost({ id: "p1" })} />);
    // The card is the only thing that says it opens the post, and it can be pressed.
    const card = screen.getByHintText("Opens the post");
    await fireEvent.press(card);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(opened));
    expect(screen.getByRole("header", { name: "Study group tonight" })).toHaveTextContent("Study group tonight");
  });
});

describe("a saved comment", () => {
  const comment = {
    id: "c1",
    body: "Room 204",
    createdAt: "2026-12-01T10:00:00.000Z",
    score: 3,
    postId: "p1",
    postTitle: "Study group tonight",
    communityName: "cs_students",
    authorHandle: "ada",
    authorUsername: "ada",
    authorImage: null,
  } as SavedCommentItem;

  it("has its Unsave button beside the card, not in it", async () => {
    jest.mocked(api.me.saved.posts).mockResolvedValue({ items: [], nextCursor: null });
    jest.mocked(api.me.saved.comments).mockResolvedValue({ items: [comment], nextCursor: null });
    jest.mocked(api.comments.save).mockResolvedValue({ saved: false });
    await wrap(<SavedScreen />);
    await fireEvent.press(await screen.findByRole("tab", { name: "Comments" }));
    const unsave = await screen.findByRole("button", { name: "Unsave comment" });
    expectReachable(unsave);

    await fireEvent.press(screen.getByText("Room 204"));
    expect(router.push).toHaveBeenCalledTimes(1);
    await fireEvent.press(unsave);
    expect(api.comments.save).toHaveBeenCalledWith("c1", false);
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it("is still one link without a button, as on a profile", async () => {
    await wrap(<CommentSummaryCard comment={comment} authorName="ada" />);
    expect(accessibleParent(screen.getByText("Room 204"))).toBe(screen.getByRole("link"));
  });
});
