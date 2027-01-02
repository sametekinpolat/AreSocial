import { AccessibilityInfo, Platform } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import ts from "typescript";
import { CHAR_COUNT_PAUSE_MS } from "@aresocial/shared/char-count";
import { TOAST_MS } from "@aresocial/shared/toast";
import { Button, Checkbox, Field, InlineAlert, Input, useToast, type Tone } from "@/components/ui";
import { useAnnounceCharCount } from "@/lib/announce";
import { ThemeProvider } from "@/theme/theme-provider";
import { TestProviders, testQueryClient } from "./providers";
import { appSources } from "./styled";

/** Errors and results are read aloud once (#447): announced on iOS, by a live region on Android. */

const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);
const announced = () => announce.mock.calls.map(([message]) => message);
const themed = (ui: React.ReactElement) => <ThemeProvider scheme="light">{ui}</ThemeProvider>;

// Each test starts well after the one before, so a repeated text counts as new.
let now = Date.now();
beforeEach(() => {
  now += 60_000;
  jest.spyOn(Date, "now").mockImplementation(() => now);
  announce.mockClear();
  jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe("on iOS", () => {
  it("announces a field's error when it appears and changes, not when it redraws", async () => {
    const field = (error: string | null, hint = "Hint") => themed(<Field label="Name" hint={hint} error={error}><Input /></Field>);
    const { rerender } = await render(field(null));
    expect(announced()).toEqual([]);
    await rerender(field("Too short."));
    await rerender(field("Too short.", "Another hint"));
    expect(announced()).toEqual(["Too short."]);
    await rerender(field("Already taken."));
    expect(announced()).toEqual(["Too short.", "Already taken."]);
    // Cleared by a new try that fails the same way.
    now += 5000;
    await rerender(field(null));
    await rerender(field("Already taken."));
    expect(announced()).toEqual(["Too short.", "Already taken.", "Already taken."]);
  });

  it("queues two errors that appear together", async () => {
    await render(
      themed(
        <>
          <Checkbox checked={false} onChange={jest.fn()} label="Terms" error="Accept the terms." />
          <Checkbox checked={false} onChange={jest.fn()} label="Privacy" error="Confirm the notice." />
        </>
      )
    );
    expect(announce.mock.calls).toEqual([
      ["Accept the terms.", { queue: true }],
      ["Confirm the notice.", { queue: true }],
    ]);
  });

  it("reads the same error from several cards once", async () => {
    await render(
      themed(
        <>
          <InlineAlert tone="danger">Offline.</InlineAlert>
          <InlineAlert tone="danger">Offline.</InlineAlert>
        </>
      )
    );
    expect(announced()).toEqual(["Offline."]);
  });

  it("announces error alerts, and others only when asked", async () => {
    await render(
      themed(
        <>
          {(["neutral", "tint", "event", "success", "warning"] as const).map((tone) => (
            <InlineAlert key={tone} tone={tone}>{`${tone} note`}</InlineAlert>
          ))}
          <InlineAlert tone="danger" announce={false}>
            Permanent warning
          </InlineAlert>
          <InlineAlert tone="danger">Wrong password.</InlineAlert>
          <InlineAlert tone="success" announce>
            Email sent.
          </InlineAlert>
        </>
      )
    );
    expect(announced()).toEqual(["Wrong password.", "Email sent."]);
  });
});

describe("on Android", () => {
  beforeEach(() => void jest.replaceProperty(Platform, "OS", "android"));

  it("leaves reading to live regions, which permanent notes don't have", async () => {
    await render(
      themed(
        <>
          <Field label="Name" error="Too short.">
            <Input />
          </Field>
          <InlineAlert tone="danger">Wrong password.</InlineAlert>
          <InlineAlert tone="tint">A note</InlineAlert>
        </>
      )
    );
    expect(announce).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    expect(screen.getByText("Too short.")).toHaveProp("accessibilityLiveRegion", "polite");
    const [error, note] = screen.getAllByRole("alert");
    expect(error).toHaveProp("accessibilityLiveRegion", "polite");
    expect(note).toHaveProp("accessibilityLiveRegion", "none");
  });
});

describe("toasts", () => {
  function Buttons() {
    const toast = useToast();
    return (["success", "neutral", "warning", "danger"] satisfies Tone[]).map((tone) => (
      <Button key={tone} onPress={() => toast(`${tone} toast`, tone)}>
        {tone}
      </Button>
    ));
  }
  beforeEach(() => void jest.useFakeTimers());
  afterEach(() => void jest.useRealTimers());

  it.each([
    ["success", TOAST_MS.success],
    ["neutral", TOAST_MS.info],
    ["warning", TOAST_MS.danger],
    ["danger", TOAST_MS.danger],
  ])("announces a %s toast once and shows it for %i ms", async (tone, ms) => {
    await render(
      <TestProviders client={testQueryClient()}>
        <Buttons />
      </TestProviders>
    );
    await fireEvent.press(screen.getByRole("button", { name: tone }));
    expect(announced()).toEqual([`${tone} toast`]);
    expect(screen.getByRole("alert")).toHaveProp("accessibilityLiveRegion", "polite");

    await act(async () => void (await jest.advanceTimersByTimeAsync(ms - 1)));
    expect(screen.getByText(`${tone} toast`)).toBeOnTheScreen();
    await act(async () => void (await jest.advanceTimersByTimeAsync(1)));
    expect(screen.queryByText(`${tone} toast`)).toBeNull();
    expect(announced()).toHaveLength(1);
  });
});

describe.each(["ios", "android"] as const)("a character counter on %s (#424)", (os) => {
  function Counter({ count }: { count: number }) {
    useAnnounceCharCount(count, 300);
    return null;
  }
  const pause = () => act(async () => void (await jest.advanceTimersByTimeAsync(CHAR_COUNT_PAUSE_MS)));
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", os);
    jest.useFakeTimers();
  });
  afterEach(() => void jest.useRealTimers());

  it("speaks once near the limit, at it and over it, after a pause", async () => {
    const { rerender } = await render(<Counter count={0} />);
    for (const count of [100, 280, 290]) await rerender(<Counter count={count} />);
    expect(announced()).toEqual([]);
    await pause();
    for (const count of [291, 300, 305, 306]) {
      await rerender(<Counter count={count} />);
      await pause();
    }
    expect(announced()).toEqual(["10 characters left", "Character limit reached", "5 characters over the limit"]);
  });

  it("says nothing about text that was there from the start", async () => {
    await render(<Counter count={295} />);
    await pause();
    expect(announced()).toEqual([]);
  });
});

describe("input names", () => {
  const INPUTS = ["TextInput", "Input", "PasswordInput"];

  /** Inputs without an `accessibilityLabel`; one that passes its props on gets it from its user. */
  function unnamed(source: string) {
    const file = ts.createSourceFile("file.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const lines: number[] = [];
    const visit = (node: ts.Node) => {
      if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && INPUTS.includes(node.tagName.getText())) {
        const named = node.attributes.properties.some((p) => ts.isJsxSpreadAttribute(p) || p.name.getText() === "accessibilityLabel");
        if (!named) lines.push(file.getLineAndCharacterOfPosition(node.getStart()).line + 1);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    return lines;
  }

  it("finds an input that only Android can name", () => {
    expect(unnamed('<Input accessibilityLabelledBy="email-label" />')).toEqual([1]);
    expect(unnamed('<Input accessibilityLabel="Email" />')).toEqual([]);
  });

  it("gives every input a name iOS reads", () => {
    const found = appSources()
      .filter(({ path }) => !/styleguide|editor-spike/.test(path))
      .flatMap(({ path, source }) => unnamed(source).map((line) => `${path}:${line}`));
    expect(found).toEqual([]);
  });
});
