import { RichTextError, sanitizeRichText, type RichTextDoc } from "../schema";
import { toPlainText } from "../plain-text";
import { joinEditorParts, type EditorPart } from "./html";

export * from "./html";
export { EDITOR_SAMPLE_DOC, PARITY_COVERAGE } from "./sample";

export type EditorRead = { content: RichTextDoc | null; length: number; error: null } | { content: null; length: 0; error: string };

/**
 * The body as the server will see it: sanitized, with its plain-text length.
 * Same checks as the server, so limits show up while typing (the web's
 * `readBody` does the same with Tiptap's JSON).
 */
export function readEditor(parts: EditorPart[]): EditorRead {
  try {
    const content = sanitizeRichText(joinEditorParts(parts));
    return { content, length: toPlainText(content).length, error: null };
  } catch (error) {
    return { content: null, length: 0, error: error instanceof RichTextError ? error.message : "Post content is not valid." };
  }
}
