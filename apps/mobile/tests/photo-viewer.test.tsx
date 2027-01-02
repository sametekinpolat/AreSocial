import { Dimensions, StyleSheet } from "react-native";
import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { PhotoCarousel } from "@/components/post/photos";
import { useToast } from "@/components/ui";
import { TestProviders, testQueryClient } from "./providers";

/** The full-screen photo viewer's fingers (#668): pinch, drag and swipe down to close. */

jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));

const WIDTH = 400;
const HEIGHT = 800;
/** Drawn 400 × 200 on the screen, so at 1× and 2× there is empty space above and below it. */
const photos = [1, 2].map((n) => ({ id: `p${n}`, url: `https://cdn.example.com/${n}.webp`, alt: `Photo ${n}`, width: 2000, height: 1000 }));

const { window, screen: full } = { window: Dimensions.get("window"), screen: Dimensions.get("screen") };
beforeAll(() => Dimensions.set({ window: { ...window, width: WIDTH, height: HEIGHT }, screen: full }));
afterAll(() => Dimensions.set({ window, screen: full }));

const client = testQueryClient();
let toast: ReturnType<typeof useToast>;
function GetToast() {
  toast = useToast();
  return null;
}
/** New each time, so rendering it again reads the photo's place again. */
const album = () => (
  <TestProviders client={client}>
    <GetToast />
    <PhotoCarousel photos={[...photos]} onUpvote={jest.fn()} />
  </TestProviders>
);
let view: Awaited<ReturnType<typeof render>>;

beforeEach(async () => {
  view = await render(album());
  await fireEvent(screen.getByLabelText("2 photos"), "layout", { nativeEvent: { layout: { width: 320, height: 240 } } });
  await fireEvent(screen.getByLabelText("Photo 1. Opens full screen"), "accessibilityAction", { nativeEvent: { actionName: "activate" } });
});

type Move = Record<string, number>;
/** One gesture from the first finger down to the last one up, through `moves`. */
const gesture = async (id: string, ...moves: Move[]) => {
  await act(async () =>
    fireGestureHandler(getByGestureTestId(id), [
      { state: State.BEGAN, ...moves[0] },
      // The event that activates a gesture isn't an update yet.
      { state: State.ACTIVE, ...moves[0] },
      ...moves.map((move) => ({ state: State.ACTIVE, ...move })),
      { state: State.END, ...moves.at(-1) },
    ])
  );
  await view.rerender(album());
};

const isOpen = () => screen.queryByText("1 of 2") !== null;
/** Where the photo is and how large, once its animation is over. */
const place = () => {
  const { transform } = StyleSheet.flatten(screen.getByTestId("photo-zoom").props.style) as { transform: Record<string, number>[] };
  return Object.assign({}, ...transform) as { translateX: number; translateY: number; scale: number };
};
const canSwipeToNext = () => {
  let node = screen.getByTestId("photo-zoom");
  while (node.props.scrollEnabled === undefined) node = node.parent!;
  return node.props.scrollEnabled as boolean;
};
const centred = { focalX: WIDTH / 2, focalY: HEIGHT / 2 };
const zoomIn = () => gesture("photo-pinch", { numberOfPointers: 2, scale: 1, ...centred }, { numberOfPointers: 2, scale: 2, ...centred });

describe("swiping down", () => {
  it("closes the viewer after a long or a fast swipe", async () => {
    await gesture("photo-swipe-down", { translationY: 20, velocityY: 100 }, { translationY: 120, velocityY: 100 });
    expect(isOpen()).toBe(false);

    await fireEvent(screen.getByLabelText("Photo 1. Opens full screen"), "accessibilityAction", { nativeEvent: { actionName: "activate" } });
    expect(isOpen()).toBe(true);
    await gesture("photo-swipe-down", { translationY: 40, velocityY: 1500 });
    expect(isOpen()).toBe(false);
  });

  it("springs back after a short one", async () => {
    await gesture("photo-swipe-down", { translationY: 40, velocityY: 100 });
    expect(isOpen()).toBe(true);
    await waitFor(() => expect(place().translateY).toBe(0));
  });

  it("does nothing while zoomed in", async () => {
    await zoomIn();
    await gesture("photo-swipe-down", { translationY: 300, velocityY: 1500 });
    expect(isOpen()).toBe(true);
  });
});

describe("zooming", () => {
  it("zooms with a pinch, and allows no swipe to the next photo until it is back at 1×", async () => {
    expect(canSwipeToNext()).toBe(true);
    await zoomIn();
    await waitFor(() => expect(place()).toEqual({ translateX: 0, translateY: 0, scale: 2 }));
    expect(canSwipeToNext()).toBe(false);

    await gesture("photo-pinch", { numberOfPointers: 2, scale: 1, ...centred }, { numberOfPointers: 2, scale: 0.4, ...centred });
    await waitFor(() => expect(place()).toEqual({ translateX: 0, translateY: 0, scale: 1 }));
    expect(canSwipeToNext()).toBe(true);
  });

  it("stays put when one finger lifts, though the middle point jumps to the other", async () => {
    await gesture(
      "photo-pinch",
      { numberOfPointers: 2, scale: 1, ...centred },
      { numberOfPointers: 2, scale: 2, ...centred },
      { numberOfPointers: 1, scale: 2, focalX: WIDTH / 2 + 90, focalY: HEIGHT / 2 + 90 }
    );
    await waitFor(() => expect(place()).toEqual({ translateX: 0, translateY: 0, scale: 2 }));
  });

  it("goes back to 4× after pinching further", async () => {
    await gesture("photo-pinch", { numberOfPointers: 2, scale: 1, ...centred }, { numberOfPointers: 2, scale: 9, ...centred });
    await waitFor(() => expect(place().scale).toBe(4));
  });

  it("drags no further than the photo's own edges", async () => {
    await zoomIn();
    await waitFor(() => expect(place().scale).toBe(2));
    await gesture("photo-pan", { numberOfPointers: 1, translationX: 0, translationY: 0 }, { numberOfPointers: 1, translationX: 900, translationY: 900 });
    // At 2× it is 800 × 400 on a 400 × 800 screen: 200 to either side, and nothing up or down.
    await waitFor(() => expect(place()).toEqual({ translateX: 200, translateY: 0, scale: 2 }));
  });
});

it("shows a toast above the photo, once (#491)", async () => {
  await act(async () => toast("No connection.", "danger"));
  const [viewer] = screen.container.queryAll((element) => element.type === "Modal");
  expect(within(viewer!).getAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
  expect(screen.getAllByText("No connection.", { includeHiddenElements: true })).toHaveLength(1);
});
