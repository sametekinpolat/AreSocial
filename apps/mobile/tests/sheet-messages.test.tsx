import { useState } from "react";
import { AccessibilityInfo, Platform, Text as NativeText } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Ban } from "lucide-react-native";
import { TOAST_MS } from "@aresocial/shared/toast";
import { SearchOverlay } from "@/components/search/search-overlay";
import { Button, FocusMenu, MenuItem, Sheet, SideSheet, useSheetFollowUp, useToast } from "@/components/ui";
import { closing } from "./mocks/modal";
import { TestProviders, testQueryClient } from "./providers";

/** Toasts above sheets, and what a choice in a sheet opens (#491). */

jest.mock("@/lib/api", () => ({ api: {} }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/providers/session", () => ({ useSession: () => ({ status: "signed-in", user: { id: "me" } }) }));

let toast: ReturnType<typeof useToast>;
function GetToast() {
  toast = useToast();
  return null;
}
const wrap = (ui: React.ReactElement) => (
  <TestProviders client={testQueryClient()}>
    <GetToast />
    {ui}
  </TestProviders>
);
const say = (message: string) => act(async () => toast(message, "success"));
/** What is beside an open sheet is hidden from VoiceOver, so toasts there are announced instead. */
const HIDDEN = { includeHiddenElements: true };
const shown = (text: string) => screen.queryAllByText(text, HIDDEN);
const modals = () => screen.container.queryAll((element) => element.type === "Modal");
const inModal = (text: string) => modals().filter((modal) => within(modal).queryByText(text, HIDDEN)).length;
const announced = () => jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mock.calls.map(([message]) => message);

beforeEach(() => jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions).mockClear());
afterEach(() => {
  closing.release();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("a toast", () => {
  const close = jest.fn();
  const rect = { x: 0, y: 100, width: 100, height: 40 };
  const windows: [string, (open: boolean) => React.ReactElement][] = [
    ["a sheet", (open) => <Sheet open={open} onClose={close} title="Ban">{null}</Sheet>],
    ["the side menu", (open) => <SideSheet open={open} onClose={close} label="Menu">{null}</SideSheet>],
    ["the message menu", (open) => <FocusMenu open={open} onClose={close} label="Options" rect={rect} item={null} align="left">{null}</FocusMenu>],
    ["search", (open) => <SearchOverlay open={open} onClose={close} />],
  ];

  it.each(windows)("shows in %s while that is open, then below it, read out once", async (name, draw) => {
    const view = await render(wrap(draw(true)));
    await say(`Over ${name}`);
    expect(shown(`Over ${name}`)).toHaveLength(1);
    expect(inModal(`Over ${name}`)).toBe(1);
    expect(screen.getByRole("alert", HIDDEN)).toHaveProp("accessibilityLiveRegion", "polite");

    await view.rerender(wrap(draw(false)));
    expect(shown(`Over ${name}`)).toHaveLength(1);
    expect(inModal(`Over ${name}`)).toBe(0);
    expect(screen.getByRole("alert", HIDDEN)).toHaveProp("accessibilityLiveRegion", "none");
    expect(announced()).toEqual([`Over ${name}`]);
  });

  it("shows only in the last of two open sheets, and keeps its remaining time when that closes", async () => {
    jest.useFakeTimers();
    const two = (second: boolean) =>
      wrap(
        <>
          <Sheet open onClose={close} title="First">{null}</Sheet>
          <Sheet open={second} onClose={close} title="Second">{null}</Sheet>
        </>
      );
    const view = await render(two(false));
    await view.rerender(two(true));
    await say("Once");
    expect(within(modals()[1]!).getByText("Once", HIDDEN)).toBeOnTheScreen();
    expect(shown("Once")).toHaveLength(1);

    await act(async () => void (await jest.advanceTimersByTimeAsync(TOAST_MS.success - 1)));
    await view.rerender(two(false));
    expect(within(modals()[0]!).getByText("Once", HIDDEN)).toBeOnTheScreen();
    await act(async () => void (await jest.advanceTimersByTimeAsync(1)));
    expect(shown("Once")).toHaveLength(0);
  });

  it("is read out on the page when its sheet closed in the same moment", async () => {
    let shut!: () => void;
    function Closing() {
      const [open, setOpen] = useState(true);
      shut = () => setOpen(false);
      return <Sheet open={open} onClose={shut} title="Ban">{null}</Sheet>;
    }
    await render(wrap(<Closing />));
    await act(async () => {
      toast("Left the sheet", "success");
      shut();
    });
    expect(inModal("Left the sheet")).toBe(0);
    expect(screen.getByRole("alert", HIDDEN)).toHaveProp("accessibilityLiveRegion", "polite");
    expect(announced()).toEqual(["Left the sheet"]);
  });

  it("lets taps through", async () => {
    await render(wrap(<Sheet open onClose={close} title="Ban">{null}</Sheet>));
    await say("In the way");
    const through = screen.container.queryAll((e) => e.props.pointerEvents === "none" && !!within(e).queryByText("In the way", HIDDEN));
    expect(through.length).toBeGreaterThan(0);
  });
});

describe("a choice in a sheet", () => {
  const ran = jest.fn();
  function Menu({ item = "a" }: { item?: string }) {
    const [open, setOpen] = useState(false);
    const menu = useSheetFollowUp(open, () => setOpen(false), item);
    return (
      <>
        <Button onPress={() => setOpen(true)}>Options</Button>
        <Sheet open={open} onClose={() => setOpen(false)} onClosed={menu.onClosed} title="Options sheet">
          <MenuItem icon={Ban} label="Ban" onPress={menu.choose(() => ran(item))} />
        </Sheet>
      </>
    );
  }
  const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
  const finish = () => act(async () => closing.finish());
  beforeEach(() => ran.mockClear());

  it("waits on an iPhone until the sheet has closed, every time", async () => {
    closing.hold();
    await render(wrap(<Menu />));
    for (const times of [1, 2]) {
      await press("Options");
      await press("Ban");
      expect(screen.queryByText("Options sheet")).toBeNull();
      expect(ran).toHaveBeenCalledTimes(times - 1);
      await finish();
      expect(ran).toHaveBeenCalledTimes(times);
    }
  });

  it("runs once after a double tap", async () => {
    closing.hold();
    await render(wrap(<Menu />));
    await press("Options");
    const row = screen.getByRole("button", { name: "Ban" });
    await act(async () => {
      row.props.onClick?.({ stopPropagation: () => {} });
      row.props.onClick?.({ stopPropagation: () => {} });
    });
    await finish();
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it("is nothing when the sheet is closed without one", async () => {
    await render(wrap(<Menu />));
    await press("Options");
    await fireEvent.press(screen.getByLabelText("Close", HIDDEN));
    expect(ran).not.toHaveBeenCalled();
  });

  it.each(["goes away", "is reused for another item"])("is dropped when its owner %s meanwhile", async (what) => {
    closing.hold();
    const view = await render(wrap(<Menu />));
    await press("Options");
    await press("Ban");
    await view.rerender(wrap(what === "goes away" ? <NativeText>Gone</NativeText> : <Menu item="b" />));
    await finish();
    expect(ran).not.toHaveBeenCalled();
  });

  it("runs at once on Android, which never reports that a modal closed", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await render(wrap(<Menu />));
    await press("Options");
    await press("Ban");
    expect(ran).toHaveBeenCalledTimes(1);
  });
});
