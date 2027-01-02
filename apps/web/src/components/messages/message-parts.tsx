import Link from "next/link";
import type { MessagePerson } from "@aresocial/shared/api";
import { personName } from "@aresocial/shared/message-format";
import { linkify } from "@aresocial/shared/linkify";
import { Avatar } from "@/components/ui/avatar";
import { UserBadge } from "@/components/ui/user-badge";
import { cn } from "@/lib/utils";

/** Small pieces shared by the inbox, the conversation and the moderators' view (#340). */

// The wording and day labels are shared with the app (#341).
export { dayLabel, goneLabel, newDay, previewOf, timeLabel } from "@aresocial/shared/message-format";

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
      {personName(person)}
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
