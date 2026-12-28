import type { ReactElement } from "react";
import { ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { REM } from "@aresocial/shared/design";
import { VoteControl } from "@/components/post/vote-control";
import { Button, Checkbox, Chip, SegmentedControl, ToggleChip } from "@/components/ui";
import { TestProviders, testQueryClient } from "./providers";
import { loadAppStyles } from "./styled";

/** The app draws the web's sizes, and what people tap is large enough (#385). */
loadAppStyles();

jest.mock("expo/metro-config", () => ({ getDefaultConfig: () => ({}) }));
jest.mock("nativewind/metro", () => ({ withNativeWind: jest.fn() }));

type Element = ReturnType<typeof screen.getByText>;
const styleOf = (element: Element) => StyleSheet.flatten(element.props.style) as ViewStyle & { fontSize?: number };
const draw = (ui: ReactElement) => render(<TestProviders client={testQueryClient()}>{ui}</TestProviders>);

describe("the size of a rem", () => {
  it("is the design tokens' in the app's build", () => {
    require("../metro.config.js");
    const { withNativeWind } = jest.requireMock("nativewind/metro") as { withNativeWind: jest.Mock };
    expect(withNativeWind).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ inlineRem: REM }));
  });

  it("gives the web's sizes", async () => {
    await render(<View testID="box" className="h-11 text-xs" />);
    expect(styleOf(screen.getByTestId("box"))).toMatchObject({ height: 44, fontSize: 12 });
  });
});

describe("touch areas", () => {
  /** The height that reacts to a tap: the control's own, and its hitSlop. */
  function touchHeight(element: Element) {
    const slop = (element.props.hitSlop ?? 0) as number | { top?: number; bottom?: number };
    const [top = 0, bottom = 0] = typeof slop === "number" ? [slop, slop] : [slop.top, slop.bottom];
    return (styleOf(element).height as number) + top + bottom;
  }

  it("are at least 44 high", async () => {
    await draw(
      <>
        <Button size="sm">Small</Button>
        <Button>Medium</Button>
        <Chip label="Label" onPress={() => {}} />
        <ToggleChip label="Pick" pressed={false} />
        <SegmentedControl label="Tabs" value="a" onChange={() => {}} options={[{ value: "a", label: "Tab" }]} />
        <VoteControl size="sm" score={1} myVote={null} onVote={() => {}} />
        <VoteControl score={1} myVote={null} onVote={() => {}} />
      </>
    );
    const controls = [...screen.getAllByRole("button"), ...screen.getAllByRole("tab")];
    expect(controls).toHaveLength(9);
    for (const control of controls) expect(touchHeight(control)).toBeGreaterThanOrEqual(44);
  });

  it("include the space around a one-line checkbox", async () => {
    await draw(<Checkbox checked={false} onChange={() => {}} label="Agree" />);
    const box = screen.getByRole("checkbox");
    const { paddingTop, paddingBottom } = styleOf(box) as { paddingTop: number; paddingBottom: number };
    const { lineHeight } = StyleSheet.flatten(screen.getByText("Agree").props.style);
    const { top, bottom } = box.props.hitSlop;
    expect(lineHeight + paddingTop + paddingBottom + top + bottom).toBe(44);
  });
});

describe("SegmentedControl", () => {
  const options = [
    { value: "a", label: "First" },
    { value: "b", label: "Second" },
    { value: "c", label: "Third" },
  ] as const;
  type Value = (typeof options)[number]["value"];
  const control = (value: Value, onChange = jest.fn()) => (
    <TestProviders client={testQueryClient()}>
      <SegmentedControl<Value> label="Tabs" value={value} onChange={onChange} options={options} />
    </TestProviders>
  );
  const layout = (x: number, width: number) => ({ nativeEvent: { layout: { x, y: 0, width, height: 36 } } });
  const scrollView = () => screen.container.queryAll((element) => element.type === "RCTScrollView")[0]!;

  it("has one selected tab, and picks another", async () => {
    const onChange = jest.fn();
    await render(control("a", onChange));
    expect(screen.getByRole("tab", { name: "First" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Second" })).not.toBeSelected();
    await fireEvent.press(screen.getByRole("tab", { name: "Second" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("fits tabs to their labels, and lets them fill the row", async () => {
    await render(control("a"));
    const style = styleOf(screen.getByRole("tab", { name: "First" }));
    expect(style.flexGrow).toBe(1);
    expect(style.flexBasis).toBeUndefined();
    expect(style.width).toBeUndefined();
  });

  it("keeps the selected tab in view", async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, "scrollTo").mockImplementation(() => {});
    const { rerender } = await render(control("a"));
    await act(async () => {
      scrollView().props.onLayout(layout(0, 200));
      ["First", "Second", "Third"].forEach((name, i) => screen.getByRole("tab", { name }).props.onLayout(layout(4 + i * 120, 120)));
    });
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 0, animated: false });
    await rerender(control("c"));
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 244 - 40, animated: true });
    scrollTo.mockRestore();
  });
});

describe("ToggleChip", () => {
  it("tells screen readers what is picked, as a button or a radio", async () => {
    const onPress = jest.fn();
    await draw(
      <>
        <ToggleChip label="On" pressed onPress={onPress} />
        <ToggleChip label="Off" pressed={false} disabled onPress={onPress} />
        <ToggleChip label="Radio" pressed accessibilityRole="radio" />
      </>
    );
    expect(screen.getByRole("button", { name: "On" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Off" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Radio" })).toBeChecked();
    await fireEvent.press(screen.getByText("On"));
    await fireEvent.press(screen.getByText("Off"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows its own colour only while pressed", async () => {
    await draw(
      <>
        <ToggleChip label="On" pressed color="#47A0FF" />
        <ToggleChip label="Off" pressed={false} color="#47A0FF" />
      </>
    );
    expect(styleOf(screen.getByRole("button", { name: "On" })).backgroundColor).toBe("#47A0FF");
    expect(styleOf(screen.getByRole("button", { name: "Off" })).backgroundColor).not.toBe("#47A0FF");
  });
});
