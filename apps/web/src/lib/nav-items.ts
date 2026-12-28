import { Bell, Compass, Home, User, type LucideIcon } from "lucide-react";
import { isPathWithin } from "@aresocial/shared/format";

/** A main destination: the sidebar lists them under "Feeds", the phone bar shows them as tabs. */
export type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  match: (pathname: string) => boolean;
  badge?: number;
  /** Your own profile: the avatar tab that opens the account drawer on phones (#305). */
  account?: boolean;
};

/**
 * The destinations this person can see. Guests get Home and Communities only:
 * no Notifications or Profile entry (#305), their phone bar ends in "Log in".
 */
export function buildNavItems(unread: number, member: { username?: string | null } | null): NavItem[] {
  const items: NavItem[] = [
    { href: "/", icon: Home, label: "Home", match: (p) => p === "/" },
    { href: "/communities", icon: Compass, label: "Communities", match: (p) => p === "/communities" },
  ];
  if (!member) return items;
  const { username } = member;
  return [
    ...items,
    {
      href: "/notifications",
      icon: Bell,
      label: "Notifications",
      match: (p) => isPathWithin(p, "/notifications"),
      badge: unread,
    },
    {
      href: username ? `/u/${username}` : "/settings/profile",
      icon: User,
      label: "Profile",
      // Usernames ignore case, so /u/Ada is ada's profile too.
      match: (p) => !!username && isPathWithin(p.toLowerCase(), `/u/${username.toLowerCase()}`),
      account: true,
    },
  ];
}
