import { Mark, mergeAttributes, type Extensions } from "@tiptap/core";
import Heading from "@tiptap/extension-heading";
import StarterKit from "@tiptap/starter-kit";
import Superscript from "@tiptap/extension-superscript";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { addressEnd, isLinkable } from "@aresocial/shared/link-rules";
import { BODY_HEADING_LEVEL, RICH_TEXT_LIMITS, isSafeHref } from "@aresocial/shared/rich-text/schema";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    spoiler: {
      toggleSpoiler: () => ReturnType;
    };
  }
}

/** Inline spoiler mark; readers reveal it with a click (see Spoiler). */
export const SpoilerMark = Mark.create({
  name: "spoiler",
  inclusive: false,
  parseHTML: () => [{ tag: "span[data-spoiler]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { "data-spoiler": "" }), 0],
  addCommands() {
    return {
      toggleSpoiler:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
  addKeyboardShortcuts() {
    return { "Mod-Shift-s": () => this.editor.commands.toggleSpoiler() };
  },
});

/**
 * Editor schema. It must stay in step with lib/rich-text/schema.ts: anything
 * the editor can produce has to survive `sanitizeRichText` on the server.
 */
const starterKit = () =>
  StarterKit.configure({
    heading: false,
    horizontalRule: false,
    underline: false,
    link: {
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      defaultProtocol: "https",
      protocols: ["http", "https"],
      // Saving links the rest: an address with a Turkish ending is linked without it (#496).
      shouldAutoLink: (url) => isLinkable(url) && addressEnd(url) === url.length,
      isAllowedUri: (url) => isSafeHref(url) && url.length <= RICH_TEXT_LIMITS.maxLinkLength,
      HTMLAttributes: { rel: "noopener noreferrer nofollow ugc", target: "_blank" },
    },
  });

export function postBodyExtensions({ placeholder }: { placeholder: string }): Extensions {
  return [
    starterKit(),
    // Headings stand alone: no bold, links or other marks inside them, like the app's editor (#180).
    Heading.extend({ marks: "" }).configure({ levels: [BODY_HEADING_LEVEL] }),
    Superscript,
    SpoilerMark,
    Table.configure({ resizable: false, renderWrapper: true }),
    TableRow,
    TableHeader,
    TableCell,
    Placeholder.configure({ placeholder }),
  ];
}

/**
 * The comment editor's schema (#156): the post editor without headings,
 * superscript or tables (`COMMENT_MARK_TYPES` / `COMMENT_BLOCK_TYPES`).
 * Markdown shortcuts (`**bold**`, `- `, `> `, ``` ` ```) work as you type.
 */
export function commentExtensions({ placeholder }: { placeholder: string }): Extensions {
  return [starterKit(), SpoilerMark, Placeholder.configure({ placeholder })];
}
