/**
 * Values this build doesn't know (#444). An installed app is often older
 * than the server, and a web tab can stay open through a deploy, so any
 * value from the server may be new. Look it up with `known` and show a
 * fallback when there is none; see "Unknown values" in docs/api/README.md.
 */

// This package has no Node or DOM types; every app that uses it has both of these.
declare const process: { env: { NODE_ENV?: string } };
declare const console: { warn(message: string): void };

const warned = new Set<string>();

/** Logs an unknown value once, in development builds only. */
export function warnUnknown(what: string, value: unknown): void {
  if (process.env.NODE_ENV === "production") return;
  const message = `Unknown ${what}: ${String(value)}. Showing a fallback.`;
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

/** The entry for a value from the server, or undefined when this build doesn't have one. */
export function known<T extends object>(table: T, key: string, what: string): T[keyof T] | undefined {
  if (Object.prototype.hasOwnProperty.call(table, key)) return table[key as keyof T];
  warnUnknown(what, key);
  return undefined;
}

/** How a notification of an unknown type reads; `text` only when the server sent no `summary`. */
export const UNKNOWN_NOTIFICATION = { label: "Notification", text: "You have a new notification" } as const;
