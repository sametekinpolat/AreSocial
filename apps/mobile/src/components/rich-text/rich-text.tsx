import { createContext, Fragment, useContext, useMemo, useState, type ReactNode } from "react";
import { ScrollView, Text as RNText, View } from "react-native";
import { inlineRuns, type InlinePart } from "@aresocial/shared/rich-text/inline-runs";
import { markdownToDoc } from "@aresocial/shared/rich-text/markdown";
import { readableDoc } from "@aresocial/shared/rich-text/unknown";
import type { RichTextBlock, RichTextDoc, RichTextInline, RichTextMark } from "@aresocial/shared/rich-text/schema";
import { Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { isWebLink, openLink } from "@/lib/links";
import { useTheme } from "@/theme/theme-provider";

/**
 * Renders a stored rich-text document natively (#173), node for node like
 * the web's RichTextContent, with the same look as its `.rich-text` styles.
 *
 * `preview` puts everything in one clamped paragraph for feed cards, like
 * the web's preview mode: links show as text there, because the whole card
 * opens the post.
 */
export function RichText({ doc: stored, preview = false, className }: { doc: RichTextDoc; preview?: boolean; className?: string }) {
  // The post may use blocks or marks newer than this app (#444).
  const doc = useMemo(() => readableDoc(stored, "Update the app to see this part"), [stored]);
  if (preview) {
    return (
      <Text numberOfLines={3} className={cx("font-body text-[15px] leading-6 text-fg-muted", className)}>
        {doc.content.map((b, i) => (
          <Fragment key={i}>
            <PreviewBlock block={b} />{" "}
          </Fragment>
        ))}
      </Text>
    );
  }
  return (
    <View className={cx("gap-3", className)}>
      {doc.content.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </View>
  );
}

/* ── Inline ─────────────────────────────────────────────────────────────── */

/**
 * The weight of the text around a mark. Italic needs it to pick the matching
 * italic face (bold italic inside bold, medium italic inside a link), because
 * iOS doesn't slant a custom font by itself.
 */
type Weight = "regular" | "medium" | "semibold" | "bold";
const WeightContext = createContext<Weight>("regular");
const ITALIC: Record<Weight, string> = {
  regular: "font-body-italic",
  medium: "font-body-medium-italic",
  semibold: "font-body-semibold-italic",
  bold: "font-body-bold-italic",
};
const useItalic = () => ITALIC[useContext(WeightContext)];

function Italic({ children, className }: { children: ReactNode; className?: string }) {
  return <RNText className={cx(useItalic(), className)}>{children}</RNText>;
}

function Weighted({ weight, className, children }: { weight: Weight; className?: string; children: ReactNode }) {
  return (
    <WeightContext.Provider value={weight}>
      <RNText className={className}>{children}</RNText>
    </WeightContext.Provider>
  );
}

// Marks wrap from the inside out, like the web, so a link is outermost.
// Neighbouring spoiler text is one spoiler (see inlineRuns).
function Inline({ nodes, preview = false }: { nodes?: RichTextInline[]; preview?: boolean }) {
  return inlineRuns(nodes).map((run, i) => {
    if (run.type !== "spoiler") return <Part key={i} part={run} preview={preview} />;
    const { link } = run;
    const spoiler = (
      <Spoiler inLink={!!link && !preview && isWebLink(link.attrs.href)}>
        {run.parts.map((p, j) => (
          <Part key={j} part={p} preview={preview} />
        ))}
      </Spoiler>
    );
    return (
      <Fragment key={i}>
        {link ? (
          <Mark mark={link} preview={preview}>
            {spoiler}
          </Mark>
        ) : (
          spoiler
        )}
      </Fragment>
    );
  });
}

function Part({ part, preview }: { part: InlinePart; preview: boolean }) {
  if (part.type === "hardBreak") return preview ? " " : "\n";
  return part.marks.reduce<ReactNode>((acc, m) => <Mark mark={m} preview={preview}>{acc}</Mark>, part.text);
}

/* Raised characters, so "x2" with a superscript 2 reads as x², the way the web's <sup> shows it. */
const SUPERSCRIPT: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", " ": " ",
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ",
  n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
};

/** The text as raised characters, or null when one of them has no raised form. */
export function toSuperscript(text: string): string | null {
  let out = "";
  for (const ch of text) {
    const up = SUPERSCRIPT[ch];
    if (up === undefined) return null;
    out += up;
  }
  return out;
}

/**
 * Text inside a line can't be moved up in React Native, so superscript uses
 * the raised characters Unicode has (digits, signs, most small letters).
 * Anything else (capitals, a styled run) falls back to smaller text.
 */
function Superscript({ children }: { children: ReactNode }) {
  const raised = typeof children === "string" ? toSuperscript(children) : null;
  if (raised) return <RNText>{raised}</RNText>;
  return <RNText className="text-[11px]">{children}</RNText>;
}

function Mark({ mark, preview, children }: { mark: RichTextMark; preview: boolean; children: ReactNode }) {
  switch (mark.type) {
    case "bold":
      return (
        <Weighted weight="bold" className="font-body-bold">
          {children}
        </Weighted>
      );
    case "italic":
      return <Italic>{children}</Italic>;
    case "strike":
      return <RNText className="text-fg-subtle line-through">{children}</RNText>;
    case "superscript":
      return <Superscript>{children}</Superscript>;
    case "code":
      return <RNText className="bg-surface-2 font-mono text-[13px]">{children}</RNText>;
    case "spoiler":
      return <Spoiler>{children}</Spoiler>;
    case "link":
      return (
        <InlineLink href={mark.attrs.href} preview={preview}>
          {children}
        </InlineLink>
      );
  }
}

/** Only web links are pressable; anything else stays plain text. */
function InlineLink({ href, preview, children }: { href: string; preview: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  if (preview || !isWebLink(href)) {
    return (
      <Weighted weight="medium" className="font-body-medium text-tint-text">
        {children}
      </Weighted>
    );
  }
  return (
    <WeightContext.Provider value="medium">
      <RNText
        accessibilityRole="link"
        accessibilityHint={`Opens ${href}`}
        onPress={() => void openLink(href, colors)}
        className="font-body-medium text-tint-text underline"
      >
        {children}
        {" ↗"}
      </RNText>
    </WeightContext.Provider>
  );
}

/**
 * Hidden until tapped, like the web's spoiler: the same surface-3 bar, the
 * tint while pressed (the web's hover) and surface-2 once shown. Text can't
 * blur inline in React Native, so instead of blurred text the bar shows an
 * italic "spoiler" in the blur's colour. Nothing of the hidden text shows,
 * and screen readers hear "Spoiler" instead of it.
 *
 * Tapping a shown spoiler hides it again (#174), except inside a link: there
 * the tap opens the link, or a link that's all spoiler could never open.
 */
export function Spoiler({ children, inLink = false }: { children: ReactNode; inLink?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const [pressed, setPressed] = useState(false);
  const italic = useItalic();
  if (revealed && inLink) return <RNText className="bg-surface-2">{children}</RNText>;
  if (revealed) {
    return (
      <RNText
        accessibilityRole="button"
        accessibilityState={{ expanded: true }}
        accessibilityHint="Double tap to hide"
        onPress={() => setRevealed(false)}
        suppressHighlighting
        className="bg-surface-2"
      >
        {children}
      </RNText>
    );
  }
  return (
    <RNText
      accessibilityRole="button"
      accessibilityLabel="Spoiler, double tap to reveal"
      accessibilityState={{ expanded: false }}
      onPress={() => setRevealed(true)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      suppressHighlighting
      className={cx(italic, pressed ? "bg-tint-soft text-tint-text" : "bg-surface-3 text-fg-muted")}
    >
      {"\u2007spoiler\u2007"}
    </RNText>
  );
}

/* ── Blocks ─────────────────────────────────────────────────────────────── */

function Blocks({ blocks }: { blocks: RichTextBlock[] }) {
  return (
    <View className="gap-2">
      {blocks.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </View>
  );
}

function Block({ block }: { block: RichTextBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <Text className="font-body text-[15px] leading-6 text-fg">
          <Inline nodes={block.content} />
        </Text>
      );
    case "heading":
      return (
        <Text accessibilityRole="header" className="mt-1 font-display text-lg leading-6 text-fg tracking-tight">
          <Inline nodes={block.content} />
        </Text>
      );
    case "codeBlock":
      return (
        <ScrollView horizontal className="rounded-control border border-line bg-surface-2" contentContainerClassName="px-4 py-3">
          <Text className="font-mono text-[13px] leading-5 text-fg">{(block.content ?? []).map((t) => t.text).join("")}</Text>
        </ScrollView>
      );
    case "bulletList":
    case "orderedList": {
      const start = block.type === "orderedList" ? (block.attrs?.start ?? 1) : 1;
      return (
        <View className="gap-1.5">
          {block.content.map((item, i) => (
            <View key={i} className="flex-row gap-2 pl-1">
              <Text
                className={cx("min-w-5 text-[15px] leading-6 text-fg-subtle", block.type === "orderedList" ? "font-body-semibold" : "font-body")}
              >
                {block.type === "orderedList" ? `${start + i}.` : "•"}
              </Text>
              <View className="flex-1">
                <Blocks blocks={item.content} />
              </View>
            </View>
          ))}
        </View>
      );
    }
    case "blockquote":
      return (
        <View className="rounded-r-control border-l-[3px] border-tint-line bg-tint-softer py-2 pl-3.5 pr-3">
          <Blocks blocks={block.content} />
        </View>
      );
    case "table":
      return (
        <ScrollView horizontal className="rounded-control border border-line">
          <View>
            {block.content.map((row, r) => (
              <View key={r} className={cx("flex-row", r > 0 && "border-t border-line")}>
                {row.content.map((cell, c) => (
                  <View
                    key={c}
                    accessibilityRole={cell.type === "tableHeader" ? "header" : undefined}
                    className={cx("w-40 px-3 py-2", c > 0 && "border-l border-line", cell.type === "tableHeader" && "bg-surface-2")}
                  >
                    <Blocks blocks={cell.content} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
  }
}

/* ── Preview (inline, clampable) ────────────────────────────────────────── */

function PreviewBlock({ block }: { block: RichTextBlock }): ReactNode {
  switch (block.type) {
    case "paragraph":
      return <Inline nodes={block.content} preview />;
    case "heading":
      return (
        <Weighted weight="semibold" className="font-body-semibold text-fg">
          <Inline nodes={block.content} preview />
        </Weighted>
      );
    case "codeBlock":
      return <RNText className="bg-surface-2 font-mono text-[13px]">{(block.content ?? []).map((t) => t.text).join(" ")}</RNText>;
    case "blockquote":
      return (
        <Italic>
          {block.content.map((b, i) => (
            <Fragment key={i}>
              <PreviewBlock block={b} />{" "}
            </Fragment>
          ))}
        </Italic>
      );
    case "bulletList":
    case "orderedList":
      return block.content.map((item, i) => (
        <Fragment key={i}>
          {block.type === "orderedList" ? `${(block.attrs?.start ?? 1) + i}. ` : "• "}
          {item.content.map((b, j) => (
            <Fragment key={j}>
              <PreviewBlock block={b} />{" "}
            </Fragment>
          ))}
        </Fragment>
      ));
    case "table":
      return block.content.map((row, r) => (
        <Fragment key={r}>
          {row.content.map((cell, c) => (
            <Fragment key={c}>
              {c > 0 && <RNText className="text-fg-subtle"> · </RNText>}
              {cell.content.map((b, j) => (
                <PreviewBlock key={j} block={b} />
              ))}
            </Fragment>
          ))}{" "}
        </Fragment>
      ));
  }
}

/**
 * A post's body: its rich-text document, or its Markdown `body` (older posts,
 * event announcements, clients without the editor) parsed into the same
 * document with the web's parser, so both apps format it alike (#214).
 */
export function PostBody({
  content,
  body,
  preview,
  className,
}: {
  content: RichTextDoc | null;
  body: string | null;
  preview?: boolean;
  className?: string;
}) {
  const parsed = useMemo(() => (content || !body ? null : markdownToDoc(body)), [content, body]);
  const doc = content ?? parsed;
  if (!doc) return null;
  return <RichText doc={doc} preview={preview} className={className} />;
}
