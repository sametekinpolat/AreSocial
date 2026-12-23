import type { NotificationType } from "@/generated/prisma/client";

/**
 * One general sentence per notification type, for pushes (#273) and for the
 * `summary` that apps show for a type they don't know yet (#444). Pushes go
 * through Expo, Google and Apple, so these never carry names, titles,
 * community names or comment text. A new type can't be added without one.
 */
export const NOTIFICATION_TEXT: Record<NotificationType, { title: string; body: string }> = {
  REPLY: { title: "New reply", body: "Someone replied to you." },
  MENTION: { title: "New mention", body: "Someone mentioned you." },
  DIRECT_MESSAGE: { title: "New message", body: "You have a new message." },
  COMMUNITY_INVITE: { title: "Community invite", body: "You're invited to join a community." },
  COMMUNITY_EVENT: { title: "New event", body: "There's a new event in one of your communities." },
  REPORTS: { title: "Reports waiting", body: "Reports are waiting for your review." },
  URGENT_REPORT: { title: "Urgent report", body: "An urgent report needs your review." },
  BADGE_REVOKED: { title: "Badge removed", body: "A moderator removed one of your badges." },
  MALWARE_BLOCKED: { title: "Upload blocked", body: "The antivirus blocked an upload." },
  COMMUNITY_DELETED: { title: "Community deleted", body: "A community you moderate was deleted." },
  MODERATION: { title: "Moderation decision", body: "A moderator made a decision about you or your content." },
  COMMUNITY_ROLE: { title: "Community role", body: "Your role in a community changed." },
};
