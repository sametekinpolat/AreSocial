"use client";

import { useState } from "react";
import { CalendarCheck, CalendarPlus, Clock, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

/** Toast for an RSVP result; `wasGoing` is the state before the tap. */
export function announceRsvp(result: { error?: string }, wasGoing: boolean) {
  if (result.error) toast.error(result.error);
  else toast.success(wasGoing ? "You're no longer going" : "You're going! 🎉");
}

const MONTH = new Intl.DateTimeFormat("en", { month: "short" });
const WEEKDAY = new Intl.DateTimeFormat("en", { weekday: "long" });
const TIME = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });

/**
 * Event "ticket": zest date stub + details, separated by a perforated edge.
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
  const start = new Date(startTime);
  const end = new Date(endTime);
  const [now] = useState(() => Date.now());
  const isPast = end.getTime() < now;

  return (
    <div
      className={cn(
        "relative flex overflow-hidden rounded-[1.1rem] border border-[color-mix(in_oklab,var(--event)_55%,var(--line))] bg-[color-mix(in_oklab,var(--event)_14%,var(--surface))]",
        className
      )}
    >
      {/* Date stub */}
      <div className="flex w-20 shrink-0 flex-col items-center justify-center bg-event py-3 text-event-fg">
        <span className="text-xs font-bold uppercase tracking-[0.14em]">{MONTH.format(start)}</span>
        <span className="font-display text-4xl font-extrabold leading-none tracking-tight">
          {start.getDate()}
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
          <p className="font-semibold" suppressHydrationWarning>{WEEKDAY.format(start)}</p>
          <p className="flex items-center gap-1.5 text-fg-muted" suppressHydrationWarning>
            <Clock className="size-3.5" />
            {TIME.format(start)} – {TIME.format(end)}
          </p>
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
