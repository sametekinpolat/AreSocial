"use server";

import { revalidatePath } from "next/cache";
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
import { requireViewer } from "@/lib/viewer";

/**
 * Direct messages on the web (#340): the same services as `/api/v1`, with
 * the same per-minute `message` limit and the request's origin (#267). The
 * user always comes from the session.
 */

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const SIGNED_OUT = "You need to log in first.";

function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: string }): Result<T> {
  return result.ok ? { ok: true, data: result.data } : { ok: false, error: result.error };
}

export async function loadInboxAction(cursor?: string | null): Promise<Result<InboxResponse>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  return unwrap(await listConversations(userId, cursor));
}

export async function loadConversationAction(conversationId: string, cursor?: string | null): Promise<Result<ConversationResponse>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  return unwrap(await getConversation(userId, conversationId, cursor));
}

/** A message to someone (from their profile), starting the conversation if needed. */
export async function sendMessageAction(to: string, body: string, clientKey?: string): Promise<Result<DirectMessage>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const limited = await limitAction("message", userId);
  if (limited) return { ok: false, error: limited.error };
  const result = await withWebOrigin(() => sendMessage(userId, to, body, clientKey));
  return result.ok ? { ok: true, data: result.data.message } : { ok: false, error: result.error };
}

export async function replyAction(conversationId: string, body: string, clientKey?: string): Promise<Result<DirectMessage>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const limited = await limitAction("message", userId);
  if (limited) return { ok: false, error: limited.error };
  const result = await withWebOrigin(() => replyInConversation(userId, conversationId, body, clientKey));
  return result.ok ? { ok: true, data: result.data.message } : { ok: false, error: result.error };
}

/** Read up to `upTo`, the newest message the reader has loaded with nothing missing before it. */
export async function markConversationReadAction(conversationId: string, upTo: string): Promise<void> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  const parsed = ReadQuerySchema.safeParse({ upTo });
  if (refused || !parsed.success) return;
  await markConversationRead(userId, conversationId, parsed.data.upTo);
}

export async function deleteMessageAction(messageId: string): Promise<Result<undefined>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = await deleteMessage(userId, messageId);
  return result.ok ? { ok: true, data: undefined } : { ok: false, error: result.error };
}

export async function setWhoCanMessageAction(whoCanMessage: string): Promise<Result<MessagingSettingsResponse>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  const result = unwrap(await setWhoCanMessage(userId, { whoCanMessage }));
  if (result.ok) revalidatePath("/settings/privacy");
  return result;
}

/** Global moderators: a reported message with its context. Each call is logged as evidence access. */
export async function reportedMessageContextAction(reportId: string): Promise<Result<ReportedMessageContext>> {
  const { userId, refused } = await requireViewer(SIGNED_OUT);
  if (refused) return refused;
  return unwrap(await getReportedMessageContext(userId, reportId));
}
