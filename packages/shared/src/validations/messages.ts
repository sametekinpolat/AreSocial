import { z } from "zod";
import { ClientKeySchema } from "../client-key";

/**
 * Direct messages (#59). One set of limits for the server, the website and
 * the app, so hints and checks never drift from validation.
 */
export const MESSAGE_LIMITS = {
  bodyMax: 2000,
  /** Messages in a conversation until the other person replies. */
  unansweredMax: 3,
  /** New conversations a user can start in a day. */
  newConversationsPerDay: 10,
  /** The same, for accounts younger than `newAccountDays`. */
  newConversationsPerDayNewAccount: 3,
  newAccountDays: 7,
  /** Messages per page of a conversation, and conversations per page of the inbox. */
  pageSize: 50,
  inboxPageSize: 30,
  /** Messages shown on each side of a reported one, to global moderators. */
  reportContext: 10,
} as const;

/** Who can start a conversation with you (Settings → Privacy). */
export const WHO_CAN_MESSAGE = ["EVERYONE", "COMMUNITIES", "STAFF_AND_MODERATORS", "MESSAGED_ONLY"] as const;
export type WhoCanMessage = (typeof WHO_CAN_MESSAGE)[number];

export const WHO_CAN_MESSAGE_LABELS: Record<WhoCanMessage, { label: string; hint: string }> = {
  EVERYONE: { label: "Everyone", hint: "Anyone on AreSocial can start a conversation with you." },
  COMMUNITIES: { label: "People in my communities", hint: "People who are in at least one community with you." },
  STAFF_AND_MODERATORS: {
    label: "University staff and moderators",
    hint: "Verified university staff, AreSocial moderators, and moderators of your communities.",
  },
  MESSAGED_ONLY: { label: "Only people I've messaged", hint: "Nobody new can start a conversation with you." },
};

export const MessageBodySchema = z
  .string({ message: "Write a message." })
  .trim()
  .min(1, "Write a message.")
  .max(MESSAGE_LIMITS.bodyMax, `Messages can be at most ${MESSAGE_LIMITS.bodyMax} characters.`);

/** Starting or continuing a conversation with someone: `POST /api/v1/messages`. */
export const SendMessageSchema = z.object({
  to: z.uuid("That user doesn't exist."),
  body: MessageBodySchema,
  clientKey: ClientKeySchema,
});
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

/** A reply inside a conversation: `POST /api/v1/conversations/{id}/messages`. */
export const ReplySchema = z.object({ body: MessageBodySchema, clientKey: ClientKeySchema });

export const WhoCanMessageSchema = z.object({
  whoCanMessage: z.enum(WHO_CAN_MESSAGE, { message: "Pick who can message you." }),
});

export const ConversationParamsSchema = z.object({ id: z.uuid() });
/**
 * `PUT /api/v1/conversations/{id}/read`: `upTo` is the newest message the
 * reader has loaded with nothing missing before it (#377).
 */
export const ReadQuerySchema = z.object({ upTo: z.uuid().optional() });
export const MessageParamsSchema = z.object({ id: z.uuid() });
/** `GET /api/v1/messages/can-message/{userId}` */
export const UserParamsSchema = z.object({ userId: z.uuid() });
