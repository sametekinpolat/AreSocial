"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import type {
  ConversationResponse,
  DirectMessage,
  InboxResponse,
  MessagingSettingsResponse,
  ReportedMessageContext,
} from "@aresocial/shared/api";
import { ReadQuerySchema } from "@aresocial/shared/validations/messages";
import { limitAction } from "@/lib/action-limits";
import { withWebOrigin } from "@/lib/web-origin";
import {
  deleteMessage,
  getConversation,
  getReportedMessageContext,
  listConversations,
  markConversationRead,
  replyInConversation,
  sendMessage,
  setWhoCanMessage,
} from "@/lib/services/messages";

/**
 * Direct messages on the web (#340): the same services as `/api/v1`, with
 * the same per-minute `message` limit and the request's origin (#267). The
 * user always comes from the session.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const SIGNED_OUT = { ok: false, error: "You need to log in first." } as const;

async function viewer() {
  const session = await auth();
  return session?.user?.id ?? null;
}

function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): Result<T> {
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function loadInboxAction(cursor?: string | null): Promise<Result<InboxResponse>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  return unwrap(await listConversations(userId, cursor));
}

export async function loadConversationAction(conversationId: string, cursor?: string | null): Promise<Result<ConversationResponse>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  return unwrap(await getConversation(userId, conversationId, cursor));
}

/** A message to someone (from their profile), starting the conversation if needed. */
export async function sendMessageAction(to: string, body: string, clientKey?: string): Promise<Result<DirectMessage>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  const limited = await limitAction("message", userId);
  if (limited) return { ok: false, error: limited.error };
  const result = await withWebOrigin(() => sendMessage(userId, to, body, clientKey));
  return result.ok ? { ok: true, data: result.data.message } : { ok: false, error: result.error };
}

export async function replyAction(conversationId: string, body: string, clientKey?: string): Promise<Result<DirectMessage>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  const limited = await limitAction("message", userId);
  if (limited) return { ok: false, error: limited.error };
  const result = await withWebOrigin(() => replyInConversation(userId, conversationId, body, clientKey));
  return result.ok ? { ok: true, data: result.data.message } : { ok: false, error: result.error };
}

/** Read up to `upTo`, the newest message the reader has loaded with nothing missing before it. */
export async function markConversationReadAction(conversationId: string, upTo: string): Promise<void> {
  const userId = await viewer();
  const parsed = ReadQuerySchema.safeParse({ upTo });
  if (!userId || !parsed.success) return;
  await markConversationRead(userId, conversationId, parsed.data.upTo);
}

export async function deleteMessageAction(messageId: string): Promise<Result<undefined>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  const result = await deleteMessage(userId, messageId);
  return result.ok ? { ok: true, data: undefined } : { ok: false, error: result.error };
}

export async function setWhoCanMessageAction(whoCanMessage: string): Promise<Result<MessagingSettingsResponse>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  const result = unwrap(await setWhoCanMessage(userId, { whoCanMessage }));
  if (result.ok) revalidatePath("/settings/privacy");
  return result;
}

/** Global moderators: a reported message with its context. Each call is logged as evidence access. */
export async function reportedMessageContextAction(reportId: string): Promise<Result<ReportedMessageContext>> {
  const userId = await viewer();
  if (!userId) return SIGNED_OUT;
  return unwrap(await getReportedMessageContext(userId, reportId));
}
