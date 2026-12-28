import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { EnrichedTextInputInstance } from "react-native-enriched-html";
import {
  Bold,
  Code,
  EyeOff,
  Heading,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  SquareCode,
  Strikethrough,
  type LucideIcon,
} from "lucide-react-native";
import { normalizeHref } from "@aresocial/shared/rich-text/schema";
import { SPOILER_STYLE } from "@aresocial/shared/rich-text/editor";
import { Button, Input, InlineAlert, Sheet, Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import type { RichTextEditorController } from "./use-rich-text-editor";

/**
 * The editor's toolbar, in the web's groups and order (#180):
 * Bold · Italic · Strikethrough · Heading | Link · Bullet list · Numbered list |
 * Spoiler · Quote · Code · Code block.
 *
 * A screen can put its own tools first (`leading`), like the composer's
 * media group, built from `ToolButton` and `Separator`.
 *
 * Each button is the native field's own toggle: with nothing selected it
 * arms the style for what's typed next, with text selected it styles that
 * text, natively and at once. Headings and code blocks take no other
 * formatting. Superscript and tables aren't offered in the app; posts that
 * have them still show them. The media group belongs to the composer.
 * Comments (#156) leave out Heading (`headings={false}`).
 */
export function EditorToolbar({
  editor,
  disabled = false,
  leading,
  headings = true,
}: {
  editor: RichTextEditorController;
  /** Offer Heading; comments have none (#156). */
  headings?: boolean;
  /** Turns the formatting tools off, e.g. while the title has focus. */
  disabled?: boolean;
  /** Tools before the formatting ones: the composer's media group. */
  leading?: ReactNode;
}) {
  const s = editor.styles;
  const [linkOpen, setLinkOpen] = useState(false);
  const off = disabled || !editor.focused;
  const heading = !!(s && (s.h1.isActive || s.h2.isActive || s.h3.isActive || s.h4.isActive || s.h5.isActive || s.h6.isActive));
  const codeBlock = !!s?.codeBlock.isActive;
  // Headings and code blocks take no inline formatting.
  const noMarks = off || heading || codeBlock;
  const spoiler = !!s?.customStyle.backgroundColor;

  const run = (command: (input: EnrichedTextInputInstance) => void) => () => editor.run(command);

  return (
    <>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        accessibilityRole="toolbar"
        accessibilityLabel="Formatting"
        contentContainerClassName="items-center gap-0.5 px-1 py-0.5"
      >
        {leading && (
          <>
            {leading}
            <Separator />
          </>
        )}
        <ToolButton label="Bold" icon={Bold} active={!!s?.bold.isActive} disabled={noMarks || !!s?.bold.isBlocking} onPress={run((i) => i.toggleBold())} />
        <ToolButton label="Italic" icon={Italic} active={!!s?.italic.isActive} disabled={noMarks || !!s?.italic.isBlocking} onPress={run((i) => i.toggleItalic())} />
        <ToolButton
          label="Strikethrough"
          icon={Strikethrough}
          active={!!s?.strikeThrough.isActive}
          disabled={noMarks || !!s?.strikeThrough.isBlocking}
          onPress={run((i) => i.toggleStrikeThrough())}
        />
        {headings && <ToolButton label="Heading" icon={Heading} active={heading} disabled={off} onPress={run((i) => i.toggleH2())} />}
        <Separator />
        <ToolButton label="Link" icon={LinkIcon} active={!!s?.link.isActive} disabled={noMarks || !!s?.link.isBlocking} onPress={() => setLinkOpen(true)} />
        <ToolButton label="Bullet list" icon={List} active={!!s?.unorderedList.isActive} disabled={off} onPress={run((i) => i.toggleUnorderedList())} />
        <ToolButton label="Numbered list" icon={ListOrdered} active={!!s?.orderedList.isActive} disabled={off} onPress={run((i) => i.toggleOrderedList())} />
        <Separator />
        <ToolButton
          label="Spoiler"
          icon={EyeOff}
          active={spoiler}
          disabled={noMarks}
          onPress={run((i) => i.setStyle({ backgroundColor: spoiler ? null : SPOILER_STYLE.backgroundColor }))}
        />
        <ToolButton label="Quote" icon={Quote} active={!!s?.blockQuote.isActive} disabled={off} onPress={run((i) => i.toggleBlockQuote())} />
        <ToolButton
          label="Code"
          icon={Code}
          active={!!s?.inlineCode.isActive}
          disabled={noMarks || !!s?.inlineCode.isBlocking}
          onPress={run((i) => i.toggleInlineCode())}
        />
        <ToolButton label="Code block" icon={SquareCode} active={codeBlock} disabled={off} onPress={run((i) => i.toggleCodeBlock())} />
      </ScrollView>
      <LinkSheet editor={editor} open={linkOpen} onClose={() => setLinkOpen(false)} />
    </>
  );
}

export function Separator() {
  return <View className="mx-1 h-6 w-px bg-line" />;
}

export function ToolButton({
  label,
  icon: Icon,
  active,
  disabled,
  onPress,
  badge,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
  /** A short note on the button, like the web's "Soon" on Video. */
  badge?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label} (${badge})` : label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 2, left: 1, right: 1 }}
      className={cx("h-10 w-10 items-center justify-center rounded-control", active && "bg-tint-soft", disabled && "opacity-40")}
    >
      {({ pressed }) => (
        <View className={cx("absolute inset-0 items-center justify-center rounded-control", pressed && !active && "bg-surface-2")}>
          <Icon size={18} color={active ? colors["tint-text"] : colors["fg-muted"]} />
          {badge && (
            <Text className="absolute -bottom-0.5 font-body-semibold text-[8px] uppercase tracking-wide text-fg-muted">{badge}</Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

/**
 * Link with custom text, like the web's link popover: the selection (or the
 * whole link under the caret) becomes the text, linked.
 */
function LinkSheet({ editor, open, onClose }: { editor: RichTextEditorController; open: boolean; onClose: () => void }) {
  const [text, setText] = useState("");
  const [href, setHref] = useState("");
  const [range, setRange] = useState({ start: 0, end: 0 });
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);

  // Prefill each time the sheet opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const link = editor.link();
      const sel = editor.selection();
      setRange(link ? { start: link.start, end: link.end } : { start: sel.start, end: sel.end });
      setText(link ? link.text : sel.text);
      setHref(link?.url ?? "");
      setEditing(!!link);
      setError(null);
    }
  }

  function apply() {
    const url = normalizeHref(href);
    if (!url) {
      setError("Enter a valid http(s) link.");
      return;
    }
    onClose();
    editor.run((input) => {
      input.setLink(range.start, range.end, text.trim() || url, url);
      input.focus();
    });
  }

  function remove() {
    onClose();
    editor.run((input) => {
      input.removeLink(range.start, range.end);
      input.focus();
    });
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? "Edit link" : "Add link"}>
      <View className="gap-1.5">
        <Text variant="label">Text</Text>
        <Input value={text} onChangeText={setText} placeholder="Link text" accessibilityLabel="Link text" />
      </View>
      <View className="gap-1.5">
        <Text variant="label">Link</Text>
        <Input
          value={href}
          onChangeText={(v) => {
            setHref(v);
            setError(null);
          }}
          placeholder="https://"
          accessibilityLabel="Link address"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          invalid={!!error}
          onSubmitEditing={apply}
        />
      </View>
      {error && <InlineAlert tone="danger">{error}</InlineAlert>}
      <View className="flex-row gap-2">
        {editing && (
          <Button variant="outline" className="flex-1" onPress={remove}>
            Remove
          </Button>
        )}
        <Button className="flex-1" onPress={apply}>
          {editing ? "Save" : "Add link"}
        </Button>
      </View>
    </Sheet>
  );
}
