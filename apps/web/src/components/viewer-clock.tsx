"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { EVENT_TIME_ZONE } from "@aresocial/shared/event-time";

/**
 * Personal dates and times are in the viewer's zone, which the server can't
 * know (#520). So the server writes them in Istanbul time, the browser starts
 * from the same text, and changes to the viewer's zone once the page is ready.
 */

const ServerNow = createContext<number | undefined>(undefined);

/** Gives the browser the server's `now`, so that "5m ago" and "Today" start the same on both. */
export function ServerClock({ now, children }: { now: number; children: ReactNode }) {
  return <ServerNow value={now}>{children}</ServerNow>;
}

const noopSubscribe = () => () => {};

/** What to pass to the date functions: nothing once the page is ready, which means this device's zone and the time now. */
export function useViewerClock(): { timeZone?: string; now?: number } {
  const serverNow = useContext(ServerNow);
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return ready ? {} : { timeZone: EVENT_TIME_ZONE, now: serverNow };
}

/** A personal date as text: `<ViewerDate date={user.createdAt} format={formatMonthYear} />`. */
export function ViewerDate({ date, format }: { date: string | Date; format: (date: string | Date, timeZone?: string) => string }) {
  return format(date, useViewerClock().timeZone);
}
