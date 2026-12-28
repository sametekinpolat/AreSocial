import type { HomeFeedSort } from "./validations/api";

/** How far back Top on the home feed goes (#420). */
export const HOME_TOP_DAYS = 7;

/** The home feed's tabs (#420): what they're called, and what an empty one says, on web and in the app. */
export const HOME_FEED_TABS: Record<HomeFeedSort, { label: string; empty: { title: string; description: string } }> = {
  new: {
    label: "Latest",
    empty: {
      title: "It's quiet in here",
      description: "Join a few communities or be the first to start a conversation.",
    },
  },
  top: {
    label: "Top",
    empty: {
      title: "Nothing new to rank",
      description: `The most upvoted posts of the last ${HOME_TOP_DAYS} days show up here.`,
    },
  },
  events: {
    label: "Events",
    empty: {
      title: "No upcoming events",
      description: "When a community plans something, it shows up here.",
    },
  },
};
