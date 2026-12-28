import { useMemo } from "react";
import { View } from "react-native";
import { EnrichedTextInput, type HtmlStyle } from "react-native-enriched-html";
import { LIVE_LINK } from "@aresocial/shared/link-rules";
import { RichText } from "@/components/rich-text/rich-text";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/theme-provider";
import type { RichTextEditorController } from "./use-rich-text-editor";

/**
 * The native editor's body (#180): a native rich-text field that styles
 * text as it's typed, like a notes app. Its styles follow the app's
 * `RichText` renderer, so a post looks the same while it's written and once
 * it's posted. Blocks with a table, from web posts, can't be edited here; they
 * show as they are, between fields, and are saved back in place. The toolbar is separate
 * (`EditorToolbar`), so a screen can pin it to the keyboard.
 */
export function RichTextEditor({
  editor,
  placeholder = "Body text (optional)",
  label = "Post body",
  minHeight = 120,
  maxHeight,
}: {
  editor: RichTextEditorController;
  placeholder?: string;
  label?: string;
  minHeight?: number;
  /** Past this height the field scrolls inside itself (the comment bar, #156). */
  maxHeight?: number;
}) {
  const { colors } = useTheme();

  // Stable objects: the native field restyles only when these really change.
  const htmlStyle = useMemo<HtmlStyle>(
    () => ({
      h2: { fontSize: 18, bold: true },
      blockquote: { borderColor: colors["tint-line"], borderWidth: 3, gapWidth: 12, color: colors.fg },
      codeblock: { color: colors.fg, backgroundColor: colors["surface-2"], borderRadius: 8 },
      code: { color: colors.fg, backgroundColor: colors["surface-2"] },
      a: { color: colors["tint-text"], textDecorationLine: "underline" },
      ul: { bulletColor: colors["fg-subtle"], bulletSize: 6, marginLeft: 4, gapWidth: 10 },
      ol: { markerColor: colors["fg-subtle"], markerFontWeight: "600", marginLeft: 4, gapWidth: 8 },
    }),
    [colors]
  );
  const style = useMemo(
    () => ({ fontFamily: "Figtree_400Regular", fontSize: 15, lineHeight: 24, color: colors.fg, minHeight, maxHeight, padding: 0 }),
    [colors, minHeight, maxHeight]
  );

  return (
    <View className="gap-3">
      {editor.pieces.map((piece, i) => {
        if (piece.kind === "kept") {
          return (
            <View key={piece.key} className="gap-1.5">
              <RichText doc={{ type: "doc", content: [piece.block] }} />
              <Text variant="small">This part can be edited on the web.</Text>
            </View>
          );
        }
        const b = editor.bind(piece.key);
        return (
          <EnrichedTextInput
            key={piece.key}
            ref={b.ref}
            testID="editor-text"
            accessibilityLabel={label}
            defaultValue={piece.html}
            // The field hides it once it has text; only a body that is all text gets one.
            placeholder={editor.pieces.length === 1 && i === 0 ? placeholder : undefined}
            placeholderTextColor={colors["fg-subtle"]}
            selectionColor={colors.tint}
            cursorColor={colors.tint}
            htmlStyle={htmlStyle}
            style={style}
            // Saving finds the other links, without their Turkish endings (#496).
            linkRegex={LIVE_LINK}
            scrollEnabled={maxHeight !== undefined}
            submitBehavior="newline"
            onChangeText={b.onChangeText}
            onChangeState={(e) => b.onChangeState(e.nativeEvent)}
            onChangeSelection={(e) => b.onChangeSelection(e.nativeEvent)}
            onLinkDetected={b.onLinkDetected}
            onFocus={b.onFocus}
          />
        );
      })}
    </View>
  );
}
