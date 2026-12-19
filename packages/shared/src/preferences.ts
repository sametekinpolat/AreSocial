/**
 * The names a PreferenceChange row (#308) uses for each logged preference,
 * so the server, the data export and later settings (#319) agree on them.
 */
export const PREFERENCE_KEYS = {
  platformUpdateEmails: "platformUpdateEmails",
} as const;

export type PreferenceKey = (typeof PREFERENCE_KEYS)[keyof typeof PREFERENCE_KEYS];
