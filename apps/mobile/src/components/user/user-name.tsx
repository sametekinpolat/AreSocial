import { router } from "expo-router";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { handleLabel } from "@aresocial/shared/format";
import { Text, UserBadge } from "@/components/ui";

/** Opens someone's profile (#163). */
export const openProfile = (username: string) => router.push({ pathname: "/u/[username]", params: { username } });

/**
 * A user's handle (#183): "u/ada" that opens their profile when they have a
 * username; otherwise the plain label (display name or `user_3f9a2c`), with
 * no "u/" and nothing to tap, since it isn't a username. With `badge`, their
 * staff title follows the name (#138, #304); the API only sends that one.
 */
export function UserName({
  username,
  label,
  badge,
  className,
}: {
  username: string | null;
  /** What to show without a username. */
  label: string;
  /** Their inline badge: the staff title, or nothing. */
  badge?: BadgeDisplay | null;
  className?: string;
}) {
  const text = handleLabel(label, username);
  const name = !username ? (
    <Text className={className}>{text}</Text>
  ) : (
    <Text
      accessibilityRole="link"
      accessibilityHint="Opens their profile"
      onPress={() => openProfile(username)}
      suppressHighlighting
      className={className}
    >
      {text}
    </Text>
  );
  if (!badge) return name;
  return (
    <>
      {name}
      <UserBadge badge={badge} className="ml-1" />
    </>
  );
}
