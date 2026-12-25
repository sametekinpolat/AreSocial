import { z } from "zod";
import { ClientKeySchema } from "../client-key";
import { RichTextError, countNodes, sanitizeRichText, type RichTextDoc } from "../rich-text/schema";
import { autolinkDoc } from "../rich-text/autolink";
import { fromPlainText, toPlainText, toPreviewText } from "../rich-text/plain-text";
import { markdownToDoc } from "../rich-text/markdown";
import { toCommentDoc } from "../rich-text/comment";
import { PostMediaInputSchema, type PostMediaInput } from "./media";
import { PostFlairFieldSchema } from "./flair";

/** Shared with composers and edit forms so UI limits never drift from validation. */
export const POST_LIMITS = {
  titleMin: 3,
  titleMax: 120,
  /** Counted on the body's plain text, so formatting never uses up the limit. */
  bodyMax: 2000,
  /** The document's size as JSON, link addresses included. The API's request limit for posts is the same. */
  contentMaxBytes: 128 * 1024,
} as const;

/**
 * The client said its body had text, but no text arrived. Refused rather than
 * saved as a title-only post, so nothing the author wrote is lost (#141).
 */
export const BODY_LOST_MESSAGE = "The text of your post didn't come through. Please try posting again.";

export const COMMENT_LIMITS = {
  /** Counted on the comment's plain text, like posts (#156). */
  bodyMax: 300,
  /** Paragraphs, items, pieces of text… Real comments of 300 characters stay far below it. */
  maxNodes: 400,
  /** The document's size as JSON, like the API's general request limit. */
  contentMaxBytes: 16 * 1024,
} as const;

/** The text is within its limit, but its formatting or link addresses are too much. */
const tooMuchFormatting = (what: "post" | "comment") => `Your ${what} is too long. Shorten it or remove some links or formatting.`;

/** Size in UTF-8. Neither `TextEncoder` nor `Buffer` exists everywhere this runs. */
const jsonBytes = (doc: RichTextDoc) => encodeURIComponent(JSON.stringify(doc)).replace(/%../g, "x").length;

/** FormData sends JSON as a string; other clients may send the object itself. */
function parseJsonField(value: unknown, ctx: z.RefinementCtx, label: string): unknown {
  if (typeof value !== "string") return value;
  if (value.trim() === "") return null;
  try {
    return JSON.parse(value);
  } catch {
    ctx.addIssue({ code: "custom", message: `${label} is not valid.` });
    return null;
  }
}

const TitleSchema = z
  .string()
  .trim()
  .min(POST_LIMITS.titleMin, `Title must be at least ${POST_LIMITS.titleMin} characters.`)
  .max(POST_LIMITS.titleMax, "Title is too long.");

/**
 * Post body. `content` is the editor's JSON document; `body` is accepted as
 * plain text from clients without the editor. Either way the result is a
 * sanitized document plus the plain text derived from it on the server, and
 * `previewText` when it has spoilers (#418).
 */
const BodyFields = {
  content: z.unknown().optional(),
  body: z.unknown().optional(),
  /** Plain-text length the editor showed; checked against what arrived. */
  bodyLength: z.coerce.number().int().min(0).optional(),
};

function toBody(
  input: { content?: unknown; body?: unknown; bodyLength?: number },
  ctx: z.RefinementCtx
): { content: RichTextDoc | null; body: string; previewText: string | null } {
  let content: RichTextDoc | null = null;
  const rawContent = parseJsonField(input.content, ctx, "Post content");
  if (rawContent !== null && rawContent !== undefined) {
    try {
      content = sanitizeRichText(rawContent);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message: error instanceof RichTextError ? error.message : "Post content is not valid.",
      });
      return { content: null, body: "", previewText: null };
    }
  } else if (typeof input.body === "string") {
    content = fromPlainText(input.body.trim());
  }
  const tooBig = !!content && jsonBytes(content) > POST_LIMITS.contentMaxBytes;
  // Bare URLs become links even when no space followed them in the editor.
  if (content) content = autolinkDoc(content);

  const body = toPlainText(content);
  if (body.length > POST_LIMITS.bodyMax || tooBig) {
    // Report it on the field the client actually sent.
    const field = rawContent !== null && rawContent !== undefined ? "content" : "body";
    const message = body.length > POST_LIMITS.bodyMax ? "Post content is too long." : tooMuchFormatting("post");
    ctx.addIssue({ code: "custom", path: [field], message });
  }
  if ((input.bodyLength ?? 0) > 0 && body.length === 0) {
    ctx.addIssue({ code: "custom", path: ["content"], message: BODY_LOST_MESSAGE });
  }
  return { content, body, previewText: toPreviewText(content) };
}

export const CreatePostSchema = z
  .object({
    title: TitleSchema,
    ...BodyFields,
    media: z.unknown().optional(),
    // Required (#195): a post always goes where its author chose.
    communityId: z.string({ error: "Pick a community to post in." }).trim().min(1, "Pick a community to post in."),
    /** One of the community's active flairs (#320); whether one is needed is the community's choice. */
    flairId: PostFlairFieldSchema,
    clientKey: ClientKeySchema,
  })
  .transform((input, ctx) => {
    const text = toBody(input, ctx);
    const media = parseMedia(input.media, ctx) ?? null;
    return { title: input.title, ...text, media, communityId: input.communityId, flairId: input.flairId ?? null, clientKey: input.clientKey };
  });

/** `undefined` when no media was sent, `null` for none, else the parsed media. */
function parseMedia(raw: unknown, ctx: z.RefinementCtx): PostMediaInput | null | undefined {
  if (raw === undefined) return undefined;
  const value = parseJsonField(raw, ctx, "Media");
  if (value === null || value === undefined) return value as null | undefined;
  const parsed = PostMediaInputSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  ctx.addIssue({ code: "custom", path: ["media"], message: parsed.error.issues[0]?.message ?? "Media is not valid." });
  return null;
}

/**
 * Editing changes the title and body, and the media when `media` is sent
 * (`null` removes it), and the flair when `flairId` is sent (#320, `null`
 * removes it). Left out, the post's media and flair stay as they were.
 */
export const UpdatePostSchema = z
  .object({ title: TitleSchema, ...BodyFields, media: z.unknown().optional(), flairId: PostFlairFieldSchema })
  .transform((input, ctx) => ({
    title: input.title,
    ...toBody(input, ctx),
    media: parseMedia(input.media, ctx),
    flairId: input.flairId,
  }));

/**
 * A comment (#156). `content` is the comment editor's document; `body` is
 * Markdown from clients without the editor (older app builds), converted to a
 * document. Either way it is reduced to the comment subset, and `body`
 * becomes the plain text derived from it, which search reads,
 * with `previewText` for previews when it has spoilers (#418).
 */
export const CommentBodySchema = z
  .object({ content: z.unknown().optional(), body: z.unknown().optional() })
  .transform((input, ctx): { content: RichTextDoc; body: string; previewText: string | null } => {
    const rawContent = parseJsonField(input.content, ctx, "Comment");
    let content: RichTextDoc | null = null;
    try {
      if (rawContent !== null && rawContent !== undefined) content = sanitizeRichText(rawContent, "Comment");
      else if (typeof input.body === "string" && input.body.trim()) content = sanitizeRichText(markdownToDoc(input.body.trim()), "Comment");
    } catch (error) {
      ctx.addIssue({ code: "custom", path: ["content"], message: error instanceof RichTextError ? error.message : "Comment is not valid." });
      return z.NEVER;
    }
    const field = rawContent !== null && rawContent !== undefined ? "content" : "body";
    if (content) content = toCommentDoc(content);
    const body = toPlainText(content);
    if (!content || !body) {
      ctx.addIssue({ code: "custom", path: [field], message: "Comment cannot be empty." });
      return z.NEVER;
    }
    if (body.length > COMMENT_LIMITS.bodyMax) {
      ctx.addIssue({ code: "custom", path: [field], message: `Comments can be at most ${COMMENT_LIMITS.bodyMax} characters.` });
      return z.NEVER;
    }
    if (countNodes(content) > COMMENT_LIMITS.maxNodes || jsonBytes(content) > COMMENT_LIMITS.contentMaxBytes) {
      ctx.addIssue({ code: "custom", path: [field], message: tooMuchFormatting("comment") });
      return z.NEVER;
    }
    return { content: autolinkDoc(content), body, previewText: toPreviewText(content) };
  });
