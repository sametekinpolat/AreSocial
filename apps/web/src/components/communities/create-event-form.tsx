"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, MoonStar } from "lucide-react";
import { eventDateValue, eventTimeToDate } from "@aresocial/shared/event-time";
import { newClientKey } from "@aresocial/shared/client-key";
import { EVENT_LIMITS, EVENT_SCHEDULED_MESSAGE } from "@aresocial/shared/validations/events";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { toast } from "@/components/ui/toast";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { EventTicket } from "@/components/post/event-ticket";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { cn } from "@/lib/utils";
import { createEventAction } from "@/actions/events";
import { callAction } from "@/lib/call-action";

type CreateEventFormProps = {
  communityId: string;
  communityName: string;
  onSuccess?: () => void;
  onCancel?: () => void;
};

const { titleMin, titleMax, descriptionMax } = EVENT_LIMITS;
const DURATIONS = [1, 2, 3] as const;

const pad = (n: number) => String(n).padStart(2, "0");

function addHours(time: string, hours: number) {
  const [h, m] = time.split(":").map(Number);
  return `${pad((h + hours) % 24)}:${pad(m)}`;
}

/**
 * Schedule an event. Shows a live ticket preview, offers quick durations and
 * handles events that run past midnight. Times are typed in Istanbul time
 * whatever the device's zone (#360), and sent as UTC ISO strings.
 */
export function CreateEventForm({ communityId, communityName, onSuccess, onCancel }: CreateEventFormProps) {
  const router = useRouter();
  const [error, setError] = useFormError("Your event wasn't scheduled.");
  /** The event an earlier try had already created, without the latest changes (#369). */
  const [savedPostId, setSavedPostId] = useState<string | null>(null);
  // One per event, so trying again after a lost answer never schedules it twice.
  const [clientKey, setClientKey] = useState(newClientKey);
  const [isPending, send] = useSend();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => eventDateValue(new Date(Date.now() + 86_400_000)));
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("20:00");
  const [touched, setTouched] = useState(false);
  const [now] = useState(() => Date.now());

  const { start, end, endsNextDay } = useMemo(() => {
    const s = eventTimeToDate(date, startTime);
    let e = eventTimeToDate(date, endTime);
    let nextDay = false;
    if (s && e && e <= s) {
      e = new Date(e.getTime() + 86_400_000);
      nextDay = true;
    }
    return { start: s, end: e, endsNextDay: nextDay };
  }, [date, startTime, endTime]);

  const titleError = title.trim().length < titleMin ? `Give it a title (at least ${titleMin} characters).` : null;
  const timeError = !start || !end
    ? "Pick a date, start and end time."
    : start.getTime() <= now
      ? "The event has to start in the future."
      : null;

  const activeDuration = start && end ? Math.round((end.getTime() - start.getTime()) / 3_600_000) : null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched(true);
    if (titleError || timeError || !start || !end) return;

    const formData = new FormData();
    formData.set("communityId", communityId);
    formData.set("communityName", communityName);
    formData.set("title", title.trim());
    if (description.trim()) formData.set("description", description.trim());
    formData.set("startTime", start.toISOString());
    formData.set("endTime", end.toISOString());
    formData.set("clientKey", clientKey);

    setError(null);
    setSavedPostId(null);
    send(async () => {
      const result = await callAction(() => createEventAction(formData));
      if (result.error) {
        setError(result.error);
        if ("savedPostId" in result) setSavedPostId(result.savedPostId ?? null);
        return;
      }
      setTitle("");
      setDescription("");
      setTouched(false);
      setClientKey(newClientKey());
      const postId = "postId" in result ? result.postId : undefined;
      toast.success(EVENT_SCHEDULED_MESSAGE, postId ? { action: { label: "View", onClick: () => router.push(`/posts/${postId}`) } } : undefined);
      onSuccess?.();
    });
  }

  const showTitleError = touched && titleError;
  const showTimeError = touched && timeError;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {/* Live preview */}
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">Preview</p>
        <div className="space-y-2 rounded-[1.1rem] border border-line bg-surface p-3">
          <p className={cn("line-clamp-2 font-display text-base font-semibold", !title.trim() && "text-fg-subtle")}>
            {title.trim() || "Your event title"}
          </p>
          {start && end ? (
            <EventTicket
              startTime={start.toISOString()}
              endTime={end.toISOString()}
              participantCount={0}
              isParticipating={false}
            />
          ) : (
            <div className="rounded-[1.1rem] border border-dashed border-line-strong p-4 text-sm text-fg-subtle">
              Pick a date and time to see the ticket.
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <Field id="event-title" label="Title" count={title.length} max={titleMax} error={showTitleError ? titleError : null}>
        <Input
          id="event-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={titleMax}
          placeholder="Sunrise run at the pier"
          disabled={isPending}
          aria-invalid={showTitleError ? true : undefined}
          aria-describedby={showTitleError ? "event-title-error" : undefined}
        />
      </Field>

      {/* When */}
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-semibold">When</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label htmlFor="event-date" className="text-xs text-fg-muted">
              Date
            </Label>
            <Input
              id="event-date"
              type="date"
              value={date}
              min={eventDateValue(new Date(now))}
              onChange={(e) => setDate(e.target.value)}
              disabled={isPending}
              aria-invalid={showTimeError ? true : undefined}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-start" className="text-xs text-fg-muted">
              Starts
            </Label>
            <Input
              id="event-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              disabled={isPending}
              aria-invalid={showTimeError ? true : undefined}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-end" className="text-xs text-fg-muted">
              Ends
            </Label>
            <Input
              id="event-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              disabled={isPending}
              aria-invalid={showTimeError ? true : undefined}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-fg-muted">Duration</span>
          {DURATIONS.map((h) => (
            <ToggleChip
              key={h}
              tone="event"
              pressed={activeDuration === h}
              onClick={() => setEndTime(addHours(startTime, h))}
              disabled={isPending || !startTime}
              className="h-8 px-3 text-xs"
            >
              {h}h
            </ToggleChip>
          ))}
          {endsNextDay && (
            <Chip tone="down">
              <MoonStar /> Ends the next day
            </Chip>
          )}
        </div>
        {showTimeError && <p className="text-sm font-medium text-danger">{timeError}</p>}
      </fieldset>

      {/* Description */}
      <Field id="event-description" label="Details" optional count={description.length} max={descriptionMax}>
        <Textarea
          id="event-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={descriptionMax}
          placeholder="Where to meet, what to bring…"
          disabled={isPending}
        />
      </Field>

      {error && (
        <InlineAlert tone="danger">
          {error}
          {savedPostId && (
            <>
              {" "}
              <Link href={`/posts/${savedPostId}`} className="underline">
                View the event
              </Link>
            </>
          )}
        </InlineAlert>
      )}

      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="event" disabled={isPending} className="flex-1">
          <CalendarPlus />
          {isPending ? "Scheduling…" : "Schedule event"}
        </Button>
      </div>
      <p className="-mt-2 text-center text-xs text-fg-subtle">
        A post announcing the event is shared in c/{communityName}.
      </p>
    </form>
  );
}
