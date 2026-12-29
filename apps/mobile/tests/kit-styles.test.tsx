import type { ReactElement } from "react";
import { StyleSheet, View, type ViewStyle, type TextStyle } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { RADII, contrast, flatten, themeColors, type ColorRole } from "@aresocial/shared/design";
import { MediaDraftView } from "@/components/composer/media-draft";
import { EventTicket } from "@/components/post/event-ticket";
import { Avatar, Button, Card, Checkbox, Chip, CountBadge, Field, InlineAlert, Input, Skeleton, Text, type ButtonVariant, type Tone } from "@/components/ui";
import { TestProviders, testQueryClient } from "./providers";
import { loadAppStyles } from "./styled";

/** The kit with the app's real styles: what is drawn, not which classes are passed. */
loadAppStyles();

type Scheme = "light" | "dark";
type Style = ViewStyle & TextStyle;
type Element = ReturnType<typeof screen.getByText>;

const SCHEMES: Scheme[] = ["light", "dark"];
const draw = (scheme: Scheme, ui: ReactElement) =>
  render(
    <TestProviders client={testQueryClient()} scheme={scheme}>
      {ui}
    </TestProviders>,
  );
const styleOf = (element: Element) => StyleSheet.flatten(element.props.style) as Style;
// Also what's hidden from screen readers, such as an event ticket's date (#429): it's still seen.
const seen = (text: string | RegExp) => screen.getByText(text, { includeHiddenElements: true });
const textStyle = (text: string) => styleOf(seen(text));

/** The colour behind an element: the nearest parent with a background. */
function behind(element: Element) {
  for (let node = element.parent; node; node = node.parent) {
    const { backgroundColor } = (StyleSheet.flatten(node.props.style) ?? {}) as Style;
    if (backgroundColor) return backgroundColor as string;
  }
  throw new Error("No background found.");
}

const BUTTON_TEXT: Record<ButtonVariant, ColorRole> = {
  primary: "tint-fg",
  accent: "accent-fg",
  event: "event-fg",
  soft: "tint-text",
  outline: "fg",
  ghost: "fg-muted",
  danger: "danger",
  link: "tint-text",
};

const SOFT_TEXT: Record<Tone, ColorRole> = {
  neutral: "fg-muted",
  tint: "tint-text",
  event: "event-fg",
  success: "success",
  warning: "warning",
  danger: "danger",
};

const SOLID_TEXT: Record<Tone, ColorRole> = {
  neutral: "fg-inverse",
  tint: "tint-fg",
  event: "event-fg",
  success: "fg-inverse",
  warning: "fg-inverse",
  danger: "danger-fill-fg",
};

const entries = <K extends string, V>(map: Record<K, V>) => Object.entries(map) as [K, V][];

describe.each(SCHEMES)("kit colours, %s (#384)", (scheme) => {
  const colors = themeColors(scheme);

  it.each(entries(BUTTON_TEXT))("draws the label of a %s button in %s", async (variant, role) => {
    await draw(scheme, <Button variant={variant}>Label</Button>);
    expect(textStyle("Label").color).toBe(colors[role]);
  });

  it.each(entries(SOFT_TEXT))("draws %s chips and alerts in %s", async (tone, role) => {
    await draw(
      scheme,
      <>
        <Chip label="chip" tone={tone} />
        <InlineAlert tone={tone}>alert</InlineAlert>
      </>,
    );
    expect(textStyle("chip").color).toBe(colors[role]);
    expect(textStyle("alert").color).toBe(colors[role]);
  });

  it.each(entries(SOLID_TEXT))("draws selected %s chips in %s", async (tone, role) => {
    await draw(scheme, <Chip label="chip" tone={tone} selected />);
    expect(textStyle("chip").color).toBe(colors[role]);
  });

  it.each(entries(SOLID_TEXT))("keeps %s chips readable, selected or not (#446)", async (tone) => {
    await draw(
      scheme,
      <>
        <Chip label="on" tone={tone} selected />
        <Chip label="off" tone={tone} />
      </>,
    );
    for (const label of ["on", "off"]) {
      const chip = screen.getByText(label);
      expect(contrast(styleOf(chip).color as string, flatten(behind(chip), colors.surface))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the unread count readable, and hides it at 0 (#446)", async () => {
    await draw(
      scheme,
      <>
        <CountBadge count={120} />
        <CountBadge count={0} />
      </>,
    );
    const count = screen.getByText("99+");
    expect(contrast(styleOf(count).color as string, behind(count))).toBeGreaterThanOrEqual(4.5);
    expect(screen.queryByText("0")).toBeNull();
  });

  it("draws errors in the danger colour", async () => {
    await draw(
      scheme,
      <>
        <Field label="Name" error="Field error">
          <Input />
        </Field>
        <Checkbox checked={false} onChange={() => {}} label="Agree" error="Checkbox error" />
      </>,
    );
    expect(textStyle("Field error").color).toBe(colors.danger);
    expect(textStyle("Checkbox error").color).toBe(colors.danger);
  });

  it("keeps event dates and event and accent buttons readable", async () => {
    await draw(
      scheme,
      <>
        <EventTicket startTime="2030-03-12T10:00:00Z" endTime="2030-03-12T11:00:00Z" participantCount={1} />
        <Button variant="event">RSVP</Button>
        <Button variant="accent">Accent</Button>
      </>,
    );
    // The month's case comes from `uppercase`, so match either.
    for (const text of ["12", /^mar$/i, "RSVP", "Accent"]) {
      const element = seen(text);
      expect(contrast(styleOf(element).color as string, behind(element))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("puts a photo's controls on the overlay, and Retry in black on white (#433)", async () => {
    const photo = { previewUrl: "file:///a.jpg", file: {} };
    const photos = [
      { ...photo, id: "failed", upload: { status: "failed", error: "Too large" } },
      { ...photo, id: "sending", upload: { status: "uploading", progress: 0.4 } },
    ];
    await draw(
      scheme,
      <MediaDraftView
        media={{ kind: "photos", photos } as never}
        onChange={() => {}}
        onUpdatePhotos={() => {}}
        onAddPhotos={() => {}}
        onRetryPhoto={() => {}}
      />,
    );
    const controls = [...screen.getAllByLabelText(/^Add a caption to /), ...screen.getAllByLabelText(/^Remove photo \d/i)];
    expect(controls).toHaveLength(4);
    for (const control of controls) expect(styleOf(control).backgroundColor).toBe(colors.overlay);
    for (const text of ["Too large", "40%"]) {
      expect(textStyle(text).color).toBe("#ffffff");
      expect(behind(screen.getByText(text))).toBe(colors.overlay);
    }
    expect(textStyle("Retry").color).toBe("#000000");
    expect(behind(screen.getByText("Retry"))).toBe("#ffffff");
  });
});

describe("kit sizes (#384)", () => {
  /** What a class gives on its own, so these tests don't depend on the size of a rem. */
  async function plain(className: string) {
    const { unmount } = await render(<View testID="plain" className={className} />);
    const style = styleOf(screen.getByTestId("plain"));
    await unmount();
    return style;
  }

  it.each(["text-xs", "text-sm", "text-lg", "text-3xl", "text-4xl"])("gives a Text with %s that size and line height", async (size) => {
    const { fontSize, lineHeight } = await plain(size);
    expect(fontSize).toEqual(expect.any(Number));
    await render(<Text className={size}>text</Text>);
    expect(textStyle("text")).toMatchObject({ fontSize, lineHeight });
  });

  it("draws the event ticket's day large", async () => {
    const { fontSize } = await plain("text-4xl");
    await draw("light", <EventTicket startTime="2030-03-12T10:00:00Z" endTime="2030-03-12T11:00:00Z" participantCount={1} />);
    expect(textStyle("12").fontSize).toBe(fontSize);
  });

  it.each([
    ["xs", "text-[10px]"],
    ["sm", "text-xs"],
    ["md", "text-sm"],
    ["lg", "text-xl"],
    ["xl", "text-2xl"],
  ] as const)("draws the initials of an %s avatar at %s", async (size, className) => {
    const { fontSize } = await plain(className);
    await render(<Avatar name="maya" size={size} />);
    expect(textStyle("MA").fontSize).toBe(fontSize);
  });

  it("keeps a Card's own padding and a Skeleton's own corners", async () => {
    const small = await plain("p-3");
    await render(
      <>
        <Card testID="card" className="p-3" />
        <View testID="box">
          <Skeleton className="h-4 rounded-card" />
        </View>
      </>,
    );
    expect(styleOf(screen.getByTestId("card"))).toMatchObject(small);
    expect(styleOf(screen.getByTestId("box").children[0] as Element).borderRadius).toBe(RADII.card);
  });

  it("gives a large button the web's height, and lines hints up with the label (#433)", async () => {
    const medium = await plain("h-11");
    // The web's h-13 and pl-7.5, from a step the app uses: only those are compiled.
    const step = ((await plain("h-4")).height as number) / 4;
    await draw(
      "light",
      <>
        <Button size="lg">Log in</Button>
        <Checkbox checked={false} onChange={() => {}} label="Agree" hint="Hint" />
        <Checkbox checked={false} onChange={() => {}} label="Agree" error="Error" />
      </>,
    );
    const { height } = styleOf(screen.getByRole("button", { name: "Log in" }));
    expect(height).toBe(step * 13);
    expect(height).toBeGreaterThan(medium.height as number);
    expect(textStyle("Hint").paddingLeft).toBe(step * 7.5);
    expect(textStyle("Error").paddingLeft).toBe(step * 7.5);
  });
});
