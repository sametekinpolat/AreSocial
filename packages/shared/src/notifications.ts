import type { AppNotification } from "./api";
import type { NotificationFilter } from "./validations/api";

/** The filters of the notifications list (#475): what they're called, and what an empty one says, on web and in the app. */
export const NOTIFICATION_TABS: Record<NotificationFilter, { label: string; empty: { title: string; description: string } }> = {
  all: {
    label: "All",
    empty: { title: "Nothing here yet", description: "Replies, mentions, invites and events will show up here." },
  },
  unread: {
    label: "Unread",
    empty: { title: "You're all caught up", description: "New activity will appear here first." },
  },
  replies: {
    label: "Replies",
    empty: { title: "No replies yet", description: "When someone replies to you, you'll see it here." },
  },
  invites: {
    label: "Invites",
    empty: { title: "No invites", description: "Community invites will show up here." },
  },
  events: {
    label: "Events",
    empty: { title: "No events", description: "New events in your communities will show up here." },
  },
};

type TypeFilter = Exclude<NotificationFilter, "all" | "unread">;

/** The filter each type is under besides All and Unread, if any (#475). */
export const NOTIFICATION_TYPE_FILTER: Record<AppNotification["type"], TypeFilter | null> = {
  REPLY: "replies",
  MENTION: "replies",
  COMMUNITY_INVITE: "invites",
  COMMUNITY_EVENT: "events",
  DIRECT_MESSAGE: null,
  REPORTS: null,
  URGENT_REPORT: null,
  BADGE_REVOKED: null,
  MALWARE_BLOCKED: null,
  COMMUNITY_DELETED: null,
  MODERATION: null,
  COMMUNITY_ROLE: null,
};

/** The types a filter shows. */
export const typesInFilter = (filter: TypeFilter) =>
  (Object.keys(NOTIFICATION_TYPE_FILTER) as AppNotification["type"][]).filter((type) => NOTIFICATION_TYPE_FILTER[type] === filter);
