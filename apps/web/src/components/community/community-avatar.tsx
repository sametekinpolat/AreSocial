import { Avatar, type AvatarProps } from "@/components/ui/avatar"
import { resolveCommunityColor } from "@/lib/theme/community-theme"

/** Squircle avatar in the community's colour. */
export function CommunityAvatar({
  name,
  color,
  iconUrl,
  size = "sm",
  className,
}: {
  name: string
  color?: string | null
  iconUrl?: string | null
  size?: AvatarProps["size"]
  className?: string
}) {
  return (
    <Avatar
      name={name}
      src={iconUrl}
      shape="squircle"
      size={size}
      color={resolveCommunityColor(name, color)}
      className={className}
    />
  )
}
