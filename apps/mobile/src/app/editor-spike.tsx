import { useState } from "react";
import { View } from "react-native";
import { EDITOR_SAMPLE_DOC } from "@aresocial/shared/rich-text/editor";
import type { RichTextBlock, RichTextDoc } from "@aresocial/shared/rich-text/schema";
import { POST_LIMITS } from "@aresocial/shared/validations/post";
import { EditorLayout } from "@/components/editor/editor-layout";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { useRichTextEditor } from "@/components/editor/use-rich-text-editor";
import { RichText } from "@/components/rich-text/rich-text";
import { Button, InlineAlert, SegmentedControl, Text } from "@/components/ui";
import { cx } from "@/lib/cx";

type View_ = "edit" | "preview" | "json";

/**
 * A post just under the length limit, with formatting throughout, for
 * checking that typing keeps up and the toolbar stays put on a phone (#180).
 */
function longPost(): RichTextDoc {
  const sentence = "Typing at the end of a long post should feel as quick as typing in a short one. ";
  const blocks: RichTextBlock[] = [];
  let length = 0;
  for (let i = 1; length + 2 * sentence.length + 40 < POST_LIMITS.bodyMax; i++) {
    blocks.push({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: `Part ${i}` }] });
    blocks.push({
      type: "paragraph",
      content: [
        { type: "text", text: sentence },
        { type: "text", text: "Bold words, ", marks: [{ type: "bold" }] },
        { type: "text", text: "a link", marks: [{ type: "link", attrs: { href: "https://example.com" } }] },
        { type: "text", text: " and " },
        { type: "text", text: "a spoiler", marks: [{ type: "spoiler" }] },
        { type: "text", text: ". " + sentence },
      ],
    });
    blocks.push({ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: `Point ${i}` }] }] }] });
    length += 2 * sentence.length + 40 + `Part ${i}Point ${i}`.length;
  }
  return { type: "doc", content: blocks };
}

/**
 * The native editor spike (#180), dev builds only: write with the editor,
 * then compare with the renderer (Preview) and the saved document (JSON).
 */
export default function EditorSpike() {
  const editor = useRichTextEditor(EDITOR_SAMPLE_DOC);
  const [view, setView] = useState<View_>("edit");
  const { read } = editor;
  const over = read.length > POST_LIMITS.bodyMax;

  return (
    <EditorLayout
      toolbar={
        view === "edit" && (
          <View className="flex-row items-center">
            <View className="flex-1">
              <EditorToolbar editor={editor} />
            </View>
            <Text className={cx("shrink-0 px-3 text-xs", over ? "text-danger" : "text-fg-subtle")}>
              {read.length.toLocaleString()} / {POST_LIMITS.bodyMax.toLocaleString()}
            </Text>
          </View>
        )
      }
    >
      <View className="flex-row gap-2">
        <Button size="sm" variant="soft" onPress={() => editor.reset(EDITOR_SAMPLE_DOC)}>
          Load sample
        </Button>
        <Button size="sm" variant="soft" onPress={() => editor.reset(longPost())}>
          Long post
        </Button>
        <Button size="sm" variant="outline" onPress={() => editor.reset(null)}>
          Clear
        </Button>
      </View>
      <SegmentedControl
        label="View"
        value={view}
        onChange={setView}
        options={[
          { value: "edit", label: "Edit" },
          { value: "preview", label: "Preview" },
          { value: "json", label: "JSON" },
        ]}
      />
      {read.error && <InlineAlert tone="danger">{read.error}</InlineAlert>}
      {view === "edit" && <RichTextEditor editor={editor} />}
      {view === "preview" &&
        (read.content ? <RichText doc={read.content} /> : <Text variant="muted">Nothing to show yet.</Text>)}
      {view === "json" && (
        <Text selectable className="font-mono text-xs text-fg-muted">
          {JSON.stringify(read.content, null, 2)}
        </Text>
      )}
    </EditorLayout>
  );
}
