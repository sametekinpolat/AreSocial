import { useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { KeyboardController } from "react-native-keyboard-controller";
import type { JoinedCommunity } from "@aresocial/shared/api";
import { CommunityPicker } from "@/components/composer/community-picker";
import { FormScreen } from "@/components/layout/form-screen";
import { Button, Input, Screen, Sheet, Text } from "@/components/ui";
import { TestProviders, testQueryClient } from "./providers";

/**
 * Forms and the keyboard (#365). There's no real keyboard here: these check
 * how the kit is put together and what closes a sheet.
 */

const draw = (ui: React.ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);
const scrollViews = () => screen.container.queryAll((element) => element.type === "RCTScrollView");
/** The library's mock draws its scroll view as a plain one that keeps the library's props. */
const keyboardScroll = () => scrollViews().find((element) => "bottomOffset" in element.props)!;

type Element = ReturnType<typeof screen.getByText>;
const onClose = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
});

/** Outside the panel, so queries skip it as hidden behind a modal. */
const backdrop = () => screen.getByLabelText("Close", { includeHiddenElements: true });

describe("Sheet", () => {
  const drawSheet = (scroll?: boolean) =>
    draw(
      <Sheet open onClose={onClose} title="Ban someone" scroll={scroll}>
        <Text>Shown to them.</Text>
        <Input accessibilityLabel="Reason" />
      </Sheet>
    );

  it("scrolls its content above the keyboard and keeps the title in place", async () => {
    await drawSheet();
    const scroll = keyboardScroll();
    expect(scroll.props).toMatchObject({ mode: "layout", keyboardShouldPersistTaps: "handled", extraKeyboardSpace: -34 });
    expect(within(scroll).getByLabelText("Reason")).toBeOnTheScreen();
    expect(within(scroll).queryByText("Ban someone")).toBeNull();
    expect(screen.getByRole("header", { name: "Ban someone" })).toBeOnTheScreen();
  });

  it("leaves scrolling to its content when asked", async () => {
    await drawSheet(false);
    expect(scrollViews()).toHaveLength(0);
    expect(screen.getByLabelText("Reason")).toBeOnTheScreen();
  });

  it("closes on a tap outside and with Android back", async () => {
    await drawSheet();
    await fireEvent.press(backdrop());
    expect(onClose).toHaveBeenCalledTimes(1);
    await fireEvent(screen.container.queryAll((element) => element.type === "Modal")[0]!, "requestClose");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  describe("swiping down", () => {
    /** Drags a finger down over an element, through the handlers of the nearest parent that takes the swipe. */
    async function swipeDown(from: Element) {
      const touch = (y: number, time: number) => ({
        nativeEvent: {},
        touchHistory: {
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: time,
          touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: 0, currentPageY: y, currentTimeStamp: time, previousPageX: 0, previousPageY: 0, previousTimeStamp: 1 }],
        },
      });
      for (let node: Element | null = from; node; node = node.parent) {
        const handlers = node.props as Record<string, ((e: unknown) => unknown) | undefined>;
        // The capture call is where React Native's PanResponder reads the movement.
        handlers.onMoveShouldSetResponderCapture?.(touch(100, 100));
        if (!handlers.onMoveShouldSetResponder?.(touch(100, 100))) continue;
        await act(async () => {
          handlers.onResponderGrant?.(touch(100, 100));
          handlers.onResponderMove?.(touch(200, 200));
          handlers.onResponderRelease?.(touch(200, 200));
        });
        return;
      }
    }
    const content = async (height: number) => {
      const scroll = keyboardScroll();
      await act(async () => {
        scroll.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 300 } } });
        scroll.props.onContentSizeChange(390, height);
      });
    };

    it("closes from the content when it fits", async () => {
      await drawSheet();
      await content(300);
      await swipeDown(screen.getByText("Shown to them."));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes only from the title when the content scrolls", async () => {
      await drawSheet();
      await content(600);
      await swipeDown(screen.getByText("Shown to them."));
      expect(onClose).not.toHaveBeenCalled();
      await swipeDown(screen.getByText("Ban someone"));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes only from the title when the content brings its own list", async () => {
      await drawSheet(false);
      await swipeDown(screen.getByText("Shown to them."));
      expect(onClose).not.toHaveBeenCalled();
      await swipeDown(screen.getByText("Ban someone"));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("closes only the keyboard on the first tap outside while typing", async () => {
    jest.mocked(KeyboardController.isVisible).mockReturnValue(true);
    await drawSheet();
    await fireEvent.press(backdrop());
    expect(KeyboardController.dismiss).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    jest.mocked(KeyboardController.isVisible).mockReturnValue(false);
    await fireEvent.press(backdrop());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it("gives the community picker one list, not one inside another", async () => {
  function Picker() {
    const [selected, setSelected] = useState<JoinedCommunity | null>(null);
    return <CommunityPicker communities={[{ id: "c1", name: "cs_students" } as JoinedCommunity]} selected={selected} onSelect={setSelected} />;
  }
  await draw(<Picker />);
  await fireEvent.press(screen.getByRole("button", { name: "Choose community" }));
  expect(scrollViews()).toHaveLength(1);
  await fireEvent.press(screen.getByRole("button", { name: /c\/cs_students/ }));
  expect(screen.getByLabelText("Community: c/cs_students. Change")).toBeOnTheScreen();
});

it.each([
  ["Screen", Screen],
  ["FormScreen", FormScreen],
])("%s scrolls its form above the keyboard", async (_, Layout) => {
  await draw(
    <Layout>
      <Text>Last field</Text>
      <Button onPress={onClose}>Send</Button>
    </Layout>
  );
  const scroll = keyboardScroll();
  expect(scroll.props).toMatchObject({ keyboardShouldPersistTaps: "handled", extraKeyboardSpace: -34 });
  await fireEvent.press(within(scroll).getByRole("button", { name: "Send" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
