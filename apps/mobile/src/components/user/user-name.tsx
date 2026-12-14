import { router } from "expo-router";
import { handleLabel } from "@aresocial/shared/format";
import { Text } from "@/components/ui";

/** Opens someone's profile (#163). */
export const openProfile = (username: string) => router.push({ pathname: "/u/[username]", params: { username } });

/**
 * A user's handle (#183): "u/ada" that opens their profile when they have a
 * username; otherwise the plain label (display name or `user_3f9a2c`), with
 * no "u/" and nothing to tap, since it isn't a username.
 */
export function UserName({
  username,
  label,
  className,
}: {
  username: string | null;
  /** What to show without a username. */
  label: string;
  className?: string;
}) {
  const text = handleLabel(label, username);
  if (!username) return <Text className={className}>{text}</Text>;
  return (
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
}
