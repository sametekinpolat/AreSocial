import { useState } from "react";
import { AccessibilityInfo } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { TOAST_MS } from "@aresocial/shared/toast";
import { SearchOverlay } from "@/components/search/search-overlay";
import { FocusMenu, Sheet, SideSheet, useToast } from "@/components/ui";
import { TestProviders, testQueryClient } from "./providers";

/** Toasts above sheets (#491). */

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
