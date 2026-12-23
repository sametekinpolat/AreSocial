import { Share } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { PostCard } from "@/components/post/post-card";
import { LECTURER_BADGE, makePost } from "./fixtures";
import { TestProviders, testQueryClient } from "./providers";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-out" }) }));

const wrap = (ui: React.ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);

describe("PostCard", () => {
  beforeEach(() => jest.mocked(router.push).mockClear());

  it("shows the community, author, title, preview and counts in the feed", async () => {
    await wrap(<PostCard post={makePost()} />);
    expect(screen.getByText("c/cs_students")).toBeOnTheScreen();
    expect(screen.getByText(/u\/maya/)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Study group tonight" })).toBeOnTheScreen();
    expect(screen.getByText("Bring your notes.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Score 10")).toBeOnTheScreen();
    expect(screen.getByLabelText("4 comments")).toBeOnTheScreen();
  });

  it("shows the author's profile photo outside the feed, or initials without one (#265)", async () => {
    const { unmount } = await wrap(<PostCard post={makePost({ authorImage: "https://cdn.example.com/avatars/maya.webp" })} context="detail" />);
    expect(screen.getByLabelText("maya").props.source).toEqual([{ uri: "https://cdn.example.com/avatars/maya.webp" }]);
    await unmount();
    await wrap(<PostCard post={makePost()} context="detail" />);
    expect(screen.getByLabelText("maya")).toHaveTextContent("MA");
  });

  it("shows a list's plain-text excerpt when the full body isn't sent (#206)", async () => {
    await wrap(<PostCard post={makePost({ content: null, body: null, excerpt: "Only the start of a long post…" })} />);
    expect(screen.getByText("Only the start of a long post…")).toBeOnTheScreen();
  });

  it("opens the post, or the community from its name", async () => {
    await wrap(<PostCard post={makePost()} />);
    await fireEvent.press(screen.getByText("Study group tonight"));
    // It waits a moment for a possible double-tap (#109).
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: "/posts/[id]", params: { id: makePost().id } }));
    await fireEvent.press(screen.getByText("c/cs_students"));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "cs_students" } });
  });

  it("keeps photo posts to the header and photos, like the web", async () => {
    const photo = { id: "p1", url: "https://cdn.example.com/1.jpg", alt: "A whiteboard", width: 800, height: 600 };
    await wrap(<PostCard post={makePost({ media: { kind: "photos", photos: [photo] } })} />);
    expect(screen.queryByText("Bring your notes.")).toBeNull();
    // The strip renders once it knows its width.
    await fireEvent(screen.getByLabelText("Photo"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
    expect(screen.getByLabelText("A whiteboard. Opens full screen")).toBeOnTheScreen();
  });

  it("opens photos full screen, ready to zoom", async () => {
    const photos = [
      { id: "p1", url: "http://localhost:8333/arel-media/1.webp", alt: "A whiteboard", width: 800, height: 600 },
      { id: "p2", url: "http://localhost:8333/arel-media/2.webp", alt: "The room", width: 800, height: 600, caption: "Room 204" },
    ];
    await wrap(<PostCard post={makePost({ media: { kind: "photos", photos } })} />);
    await fireEvent(screen.getByLabelText("2 photos"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
    // Screen readers open it at once (a finger's single tap waits for a double-tap, #109).
    await fireEvent(screen.getByLabelText("A whiteboard. Opens full screen"), "accessibilityAction", { nativeEvent: { actionName: "activate" } });
    expect(screen.getByText("1 of 2")).toBeOnTheScreen();
    expect(screen.getAllByHintText("Pinch or double tap to zoom")).toHaveLength(2);
    await fireEvent.press(screen.getByRole("button", { name: "Close photo" }));
    expect(screen.queryByText("1 of 2")).toBeNull();
  });

    it("shows pinned, flair and event details", async () => {
    const start = "2026-12-14T18:00:00.000Z";
    await wrap(
      <PostCard
        post={makePost({
          isPinned: true,
          flair: { id: "f1", name: "Exam", colorHex: "#FF4A47" },
          event: { id: "e1", startTime: start, endTime: "2026-12-14T20:00:00.000Z", participantCount: 7, isParticipating: false },
        })}
        context="community"
      />
    );
    expect(screen.getByText("Pinned")).toBeOnTheScreen();
    expect(screen.getByText("Exam")).toBeOnTheScreen();
    expect(screen.getByText("Event")).toBeOnTheScreen();
    expect(screen.getByText("7 going")).toBeOnTheScreen();
  });

  it("opens the community's feed filtered by the post's flair (#320)", async () => {
    await wrap(<PostCard post={makePost({ flair: { id: "f1", name: "Exam", colorHex: "#FF4A47" } })} />);
    await fireEvent.press(screen.getByRole("button", { name: "Exam posts in c/cs_students" }));
    expect(router.push).toHaveBeenCalledWith({ pathname: "/communities/[name]", params: { name: "cs_students", flair: "f1" } });
  });

  it("shares the post's website link", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await wrap(<PostCard post={makePost()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Share" }));
    const url = `http://192.168.1.20:3000/communities/cs_students/comments/${makePost().id}/study_group_tonight`;
    expect(share).toHaveBeenCalledWith({ title: "Study group tonight", message: url, url });
  });

  it("shows a staff author's title next to their name, in the feed and on the post (#304)", async () => {
    const { unmount } = await wrap(<PostCard post={makePost({ authorBadge: LECTURER_BADGE })} />);
    expect(screen.getByRole("button", { name: "Lecturer: Verified university staff" })).toBeOnTheScreen();
    await unmount();
    await wrap(<PostCard post={makePost({ authorBadge: LECTURER_BADGE })} context="detail" />);
    expect(screen.getByRole("button", { name: "Lecturer: Verified university staff" })).toBeOnTheScreen();
  });

  it("shows no badge for authors without a title", async () => {
    await wrap(<PostCard post={makePost({ authorBadge: null })} />);
    expect(screen.queryByTestId("user-badge")).toBeNull();
  });
});
