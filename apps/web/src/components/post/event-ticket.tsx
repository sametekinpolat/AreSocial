"use client";

import { useState, useSyncExternalStore } from "react";
import { CalendarCheck, CalendarPlus, Clock, Users } from "lucide-react";
import { deviceSharesEventZone, EVENT_TIME_ZONE_LABEL, eventTimeParts } from "@aresocial/shared/event-time";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { PostEventInfo } from "@aresocial/shared/posts";
import { useRsvp } from "@/hooks/use-rsvp";
import type { Dated } from "@/lib/dated";

const noopSubscribe = () => () => {};

/**
 * Event "ticket": zest date stub + details, separated by a perforated edge.
 * Times are Istanbul time for everyone (#360). A viewer in another zone is
 * told so once the page is ready, because the server can't know their zone.
 */
export function EventTicket({
  startTime,
  endTime,
  participantCount,
  isParticipating,
  onRsvp,
  disabled,
  className,
}: {
  startTime: string;
  endTime: string;
  participantCount: number;
  isParticipating: boolean;
  onRsvp?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const start = eventTimeParts(startTime);
  const end = eventTimeParts(endTime);
  const showZone = useSyncExternalStore(noopSubscribe, () => !deviceSharesEventZone(startTime), () => false);
  const [now] = useState(() => Date.now());
  const isPast = new Date(endTime).getTime() < now;

  return (
    <div
      className={cn(
        "relative flex overflow-hidden rounded-[1.1rem] border border-[color-mix(in_oklab,var(--event)_55%,var(--line))] bg-[color-mix(in_oklab,var(--event)_14%,var(--surface))]",
        className
      )}
    >
      {/* Date stub */}
      <div className="flex w-20 shrink-0 flex-col items-center justify-center bg-event py-3 text-event-fg">
        <span className="text-xs font-bold uppercase tracking-[0.14em]">{start.month}</span>
        <span className="font-display text-4xl font-extrabold leading-none tracking-tight">
          {start.day}
        </span>
      </div>

      {/* Perforation */}
      <div aria-hidden className="relative w-0 border-l-2 border-dashed border-[color-mix(in_oklab,var(--event)_70%,var(--fg)_10%)]">
        <span className="absolute -left-2.5 -top-2.5 size-5 rounded-full bg-surface" />
        <span className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-surface" />
      </div>

      {/* Details */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 space-y-1 text-sm">
          <p className="font-semibold">{start.weekday}</p>
          <p className="flex items-center gap-1.5 text-fg-muted">
            <Clock className="size-3.5" />
            {start.time} – {end.time}
          </p>
          {showZone && <p className="text-xs text-fg-subtle">{EVENT_TIME_ZONE_LABEL}</p>}
          <p className="flex items-center gap-1.5 text-fg-muted">
            <Users className="size-3.5" />
            {participantCount} going
          </p>
        </div>
        {onRsvp && !isPast && (
          <Button
            size="sm"
            variant={isParticipating ? "outline" : "event"}
            onClick={onRsvp}
            disabled={disabled}
            aria-pressed={isParticipating}
          >
            {isParticipating ? <CalendarCheck /> : <CalendarPlus />}
            {isParticipating ? "Going" : "RSVP"}
          </Button>
        )}
        {isPast && <span className="text-xs font-semibold text-fg-subtle">Ended</span>}
      </div>
    </div>
  );
}

/** The ticket on an event's post, with the viewer's RSVP. `onGuest` takes the tap of someone who isn't logged in. */
export function PostEventTicket({
  event,
  communityName,
  isLoggedIn,
  onGuest,
}: {
  event: PostEventInfo & Dated;
  communityName: string;
  isLoggedIn: boolean;
  onGuest?: () => void;
}) {
  const { going, participantCount, toggle, isPending } = useRsvp(event, communityName);
  return (
    <EventTicket
      startTime={event.startTime}
      endTime={event.endTime}
      participantCount={participantCount}
      isParticipating={going}
      onRsvp={isLoggedIn ? toggle : onGuest}
      disabled={isPending}
    />
  );
}
