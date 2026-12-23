/**
 * The conversation on screen (#341), if any. The live stream doesn't count
 * its new messages as unread, and its pushes show no banner while the stream
 * is up: the message is already on screen.
 */
let openId: string | null = null;

export function setOpenConversation(id: string | null) {
  openId = id;
}

export const openConversation = () => openId;

/** True for a push about the conversation on screen (`data.url` is `/messages/{id}`). */
export function isAboutOpenConversation(data: Record<string, unknown> | undefined): boolean {
  return !!openId && data?.url === `/messages/${openId}`;
}

/** Whether the live stream is up, for code outside React (#378). */
let live = false;

export function setStreamLive(value: boolean) {
  live = value;
}

export const streamLive = () => live;
