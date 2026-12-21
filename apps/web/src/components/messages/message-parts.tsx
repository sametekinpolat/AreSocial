import Link from "next/link";
import type { DirectMessage, MessagePerson } from "@aresocial/shared/api";
import { linkify } from "@aresocial/shared/linkify";
import { Avatar } from "@/components/ui/avatar";
import { UserBadge } from "@/components/ui/user-badge";
import { cn } from "@/lib/utils";

/** Small pieces shared by the inbox, the conversation and the moderators' view (#340). */

/** How a message shows when its text is gone. */
export const GONE_LABEL = { deleted: "Message deleted", removed: "Message removed by a moderator" } as const;

/** The one-line preview in the inbox. */
export function previewOf(message: DirectMessage | null, viewerId: string | null): string {
  if (!message) return "";
  if (message.state !== "visible") return GONE_LABEL[message.state];
  return `${message.senderId === viewerId ? "You: " : ""}${message.body ?? ""}`;
}

/** Plain text with clickable http(s) links; line breaks kept. */
export function MessageText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>
      {linkify(text).map((part, i) =>
        part.kind === "text" ? (
          part.text
        ) : (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline underline-offset-2 hover:opacity-80"
          >
            {part.text}
          </a>
        )
      )}
    </p>
  );
}

/** The other person: avatar, name and staff badge, linked to their profile unless deleted. */
export function PersonLine({
  person,
  size = "md",
  link = false,
  className,
}: {
  person: MessagePerson;
  size?: "sm" | "md";
  link?: boolean;
  className?: string;
}) {
  const name = (
    <span className={cn("truncate font-semibold", person.deleted && "text-fg-muted")}>
      {person.deleted ? person.handle : `u/${person.handle}`}
    </span>
  );
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <Avatar name={person.handle} src={person.image} size={size} />
      <span className="flex min-w-0 items-center gap-1.5">
        {link && person.username && !person.deleted ? (
          <Link href={`/u/${person.username}`} className="min-w-0 truncate hover:underline">
            {name}
          </Link>
        ) : (
          name
        )}
        {person.badge && <UserBadge badge={person.badge} />}
      </span>
    </span>
  );
}

const DAY = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" });
const DAY_YEAR = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" });
const TIME = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });

/** "Today", "Yesterday", "Monday 21 December", or with the year when it isn't this year. */
export function dayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.getFullYear() === now.getFullYear() ? DAY.format(date) : DAY_YEAR.format(date);
}

export const timeLabel = (iso: string) => TIME.format(new Date(iso));

/** The day label to show above `dates[i]`, or null when it's the same day as the one before. */
export function newDay(dates: string[], i: number): string | null {
  const label = dayLabel(dates[i]!);
  return i > 0 && dayLabel(dates[i - 1]!) === label ? null : label;
}
