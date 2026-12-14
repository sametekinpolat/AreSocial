import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type UserLinkProps = Omit<ComponentProps<typeof Link>, "href" | "children"> & {
  /** The user's username; `null` when they have none yet. */
  username: string | null;
  /** What to show without a username: their display name or placeholder. */
  label: string;
  /** Replaces the "u/name" text, e.g. with an avatar. */
  children?: ReactNode;
};

/**
 * A user's handle (#183): "u/ada" linked to their profile when they have a
 * username; otherwise the plain label with no "u/" and no link, since a
 * display name or `user_3f9a2c` isn't a username and its link would 404 or
 * open someone else's profile.
 */
export function UserLink({ username, label, children, className, ...props }: UserLinkProps) {
  if (!username) return <span className={className}>{children ?? label}</span>;
  return (
    <Link href={`/u/${username}`} className={className} {...props}>
      {children ?? `u/${username}`}
    </Link>
  );
}
