import { RichTextError, sanitizeRichText, type RichTextDoc } from "../schema";
import { toPlainText } from "../plain-text";
import { joinEditorParts, type EditorPart } from "./parts";

export * from "./html";
export * from "./parts";
export { EDITOR_SAMPLE_DOC, PARITY_COVERAGE } from "./sample";

/** `simplified`: saving loses formatting in a part the author changed (see `SIMPLIFIED_NOTICE`). */
export type EditorRead =
  | { content: RichTextDoc | null; length: number; simplified: boolean; error: null }
  | { content: null; length: 0; simplified: false; error: string };

/**
 * The body as the server will see it: sanitized, with its plain-text length.
 * Same checks as the server, so limits show up while typing (the web's
 * `readBody` does the same with Tiptap's JSON).
 */
export function readEditor(parts: EditorPart[]): EditorRead {
  try {
    const { doc, simplified } = joinEditorParts(parts);
    const content = sanitizeRichText(doc);
    return { content, length: toPlainText(content).length, simplified, error: null };
  } catch (error) {
    return { content: null, length: 0, simplified: false, error: error instanceof RichTextError ? error.message : "Post content is not valid." };
  }
}
