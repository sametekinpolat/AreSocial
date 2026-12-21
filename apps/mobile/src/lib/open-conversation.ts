/**
 * The conversation on screen (#341), if any. The live stream doesn't count
 * its new messages as unread, and its pushes show no banner while the app
 * is open: the message is already on screen.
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
