import { Dimensions, Platform, Share } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { DOUBLE_TAP_MS } from "@/components/post/double-tap-upvote";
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
    expect(screen.getAllByHintText("Pinch or double tap to zoom")).toHaveLength(1);
    await fireEvent.press(screen.getByRole("button", { name: "Close photo" }));
    expect(screen.queryByText("1 of 2")).toBeNull();
  });

  describe("opening a photo with a screen reader (#706)", () => {
    const originalOS = Platform.OS;
    afterEach(() => {
      Platform.OS = originalOS;
      jest.useRealTimers();
    });

    const showPhoto = async (os: "ios" | "android") => {
      Platform.OS = os;
      const photo = { id: "p1", url: "https://cdn.example.com/1.jpg", alt: "A whiteboard", width: 800, height: 600 };
      await wrap(<PostCard post={makePost({ media: { kind: "photos", photos: [photo] } })} context="detail" />);
      await fireEvent(screen.getByLabelText("Photo"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
      jest.useFakeTimers();
      return screen.getByLabelText("A whiteboard. Opens full screen");
    };
    const viewer = () => screen.queryByRole("button", { name: "Close photo" });

    it("opens at once with VoiceOver, without an extra action", async () => {
      const photo = await showPhoto("ios");
      expect(photo.props.accessibilityActions).toBeUndefined();
      await fireEvent(photo, "accessibilityTap");
      expect(viewer()).toBeOnTheScreen();
    });

    it("opens at once with TalkBack's activate action", async () => {
      const photo = await showPhoto("android");
      expect(photo.props.accessibilityActions).toEqual([{ name: "activate" }]);
      await fireEvent(photo, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
      expect(viewer()).toBeOnTheScreen();
    });

    it("still waits for a second tap when touched", async () => {
      const photo = await showPhoto("ios");
      await fireEvent.press(photo, { nativeEvent: { pageX: 40, pageY: 30 } });
      await act(async () => jest.advanceTimersByTime(DOUBLE_TAP_MS - 1));
      expect(viewer()).toBeNull();
      await act(async () => jest.advanceTimersByTime(1));
      expect(viewer()).toBeOnTheScreen();
    });
  });

  describe("loading an album (#431)", () => {
    const file = (i: number, w: number) => `https://cdn.example.com/${i}-${w}.webp`;
    const photos = Array.from({ length: 20 }, (_, i) => ({
      id: `p${i}`,
      url: file(i, 2048),
      srcSet: [640, 1280, 2048].map((w) => `${file(i, w)} ${w}w`).join(", "),
      alt: `Photo ${i}`,
      width: 2048,
      height: 1536,
    }));
    const slides = () => screen.queryAllByLabelText(/Opens full screen/);
    const inViewer = () => screen.queryAllByHintText("Pinch or double tap to zoom");
    const uri = (node: { props: Record<string, unknown> }) => (node.props.source as { uri: string }[])[0].uri;
    const image = (i: number) => screen.queryByTestId(`photo-p${i}-image`);
    const backdrop = (i: number) => screen.getByTestId(`photo-p${i}-backdrop`);
    /** A new event each time: firing one changes it. */
    const loaded = () => ({ nativeEvent: { cacheType: "none", source: { url: "", width: 640, height: 480, mediaType: null } } });
    const listOf = (node: ReturnType<typeof screen.getByLabelText>) => {
      let list = node;
      while (!list.props.onMomentumScrollEnd) list = list.parent!;
      return list;
    };
    const metrics = (x: number, width: number) => ({
      nativeEvent: { contentOffset: { x, y: 0 }, contentSize: { width: width * 20, height: 240 }, layoutMeasurement: { width, height: 240 } },
    });
    /** Gives the list its size, as the phone does, and lets it fill its window. */
    const settle = async (node: ReturnType<typeof screen.getByLabelText>, width: number, x = 0) => {
      const list = listOf(node);
      await act(async () => {
        list.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 240 } } });
        list.props.onContentSizeChange(width * 20, 240);
        list.props.onScroll({ ...metrics(x, width), timeStamp: Date.now() });
        list.props.onMomentumScrollEnd(metrics(x, width));
      });
      await act(async () => new Promise((done) => setTimeout(done, 100)));
    };
    const showCard = async () => {
      await wrap(<PostCard post={makePost({ media: { kind: "photos", photos } })} />);
      await fireEvent(screen.getByLabelText("20 photos"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
    };
    const open = (i: number) =>
      fireEvent(screen.getByLabelText(`Photo ${i}. Opens full screen`), "accessibilityAction", { nativeEvent: { actionName: "activate" } });

    it("creates one photo, then the next one, and drops those left behind", async () => {
      await showCard();
      expect(slides()).toHaveLength(1);
      await settle(slides()[0], 320);
      expect(slides()).toHaveLength(2);
      await settle(slides()[0], 320, 320 * 5);
      expect(slides().length).toBeLessThanOrEqual(5);
      expect(screen.getByLabelText("Photo 5. Opens full screen")).toBeOnTheScreen();
      expect(screen.queryByLabelText("Photo 1. Opens full screen")).toBeNull();
    });

    it("loads the small file first, and the sharp one only for the photo on screen", async () => {
      await showCard();
      await settle(slides()[0], 320);
      expect(uri(backdrop(0))).toBe(file(0, 640));
      expect(image(0)).toBeNull();
      await fireEvent(backdrop(0), "load", loaded());
      await fireEvent(backdrop(1), "load", loaded());
      // Jest's screen has a density of 2: exactly 640 pixels for a 320-point card.
      expect(uri(image(0)!)).toBe(file(0, 640));
      expect(uri(image(1)!)).toBe(file(1, 640));
    });

    it("sharpens a photo once you swipe to it, and keeps the preview meanwhile", async () => {
      await wrap(<PostCard post={makePost({ media: { kind: "photos", photos } })} />);
      await fireEvent(screen.getByLabelText("20 photos"), "layout", { nativeEvent: { layout: { width: 400, height: 300 } } });
      await settle(slides()[0], 400);
      await fireEvent(backdrop(0), "load", loaded());
      await fireEvent(backdrop(1), "load", loaded());
      expect(uri(image(0)!)).toBe(file(0, 1280));
      expect(image(0)!.props.placeholder).toEqual([{ uri: file(0, 640) }]);
      expect(uri(image(1)!)).toBe(file(1, 640));
      await settle(slides()[0], 400, 400);
      expect(uri(image(1)!)).toBe(file(1, 1280));
    });

    it("still loads the sharp photo when the small file fails", async () => {
      await showCard();
      await fireEvent(backdrop(0), "error", { nativeEvent: { error: "404" } });
      expect(image(0)).not.toBeNull();
    });

    it("opens the viewer on the tapped photo alone, and stays on it when the phone turns", async () => {
      await showCard();
      await settle(slides()[0], 320, 320 * 9);
      await open(9);
      expect(screen.getByText("10 of 20")).toBeOnTheScreen();
      expect(inViewer().map((node) => node.props.accessibilityLabel)).toEqual(["Photo 9"]);

      const { window, screen: full } = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
      await act(async () => Dimensions.set({ window: { ...window, width: window.height, height: window.width }, screen: full }));
      expect(screen.getByText("10 of 20")).toBeOnTheScreen();
      expect(inViewer().map((node) => node.props.accessibilityLabel)).toEqual(["Photo 9"]);
      await act(async () => Dimensions.set({ window, screen: full }));
    });

    it("loads the largest file only after zooming in", async () => {
      const window = Dimensions.get("window");
      const full = Dimensions.get("screen");
      await act(async () => Dimensions.set({ window: { ...window, width: 360, height: 800 }, screen: full }));
      await showCard();
      await open(0);
      expect(uri(inViewer()[0])).toBe(file(0, 1280));
      expect(inViewer()[0].props.allowDownscaling).toBe(true);
      await act(async () => fireGestureHandler(getByGestureTestId("photo-zoom-double-tap"), [{ state: State.BEGAN }, { state: State.ACTIVE, x: 10, y: 10 }, { state: State.END }]));
      await waitFor(() => expect(uri(inViewer()[0])).toBe(file(0, 2048)));
      expect(inViewer()[0].props.allowDownscaling).toBe(false);
      await act(async () => Dimensions.set({ window, screen: full }));
    });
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
