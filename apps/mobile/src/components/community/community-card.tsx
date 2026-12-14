import { memo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Check, Crown, Lock, ShieldAlert, Users } from "lucide-react-native";
import type { CommunityListItem } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount } from "@aresocial/shared/format";
import { Avatar, Button, Chip, Text } from "@/components/ui";
import { useMembership } from "@/hooks/use-communities";
import { CommunityTheme } from "@/theme/theme-provider";

/**
 * A community tile in its own colour, like the web's CommunityCard (#163).
 * The card opens the community; Join works in place. Leaving happens on the
 * community's page, where it asks first. The owner sees "Owner".
 */
export const CommunityCard = memo(function CommunityCard({ community }: { community: CommunityListItem }) {
  const { setMember, isPending } = useMembership(community.name, { isMember: community.isMember, memberCount: community.memberCount });
  const open = () => router.push({ pathname: "/communities/[name]", params: { name: community.name } });

  return (
    <CommunityTheme name={community.name} className="overflow-hidden rounded-card border border-line bg-surface">
      {/* Not one accessible element: screen readers would then skip the Join button. The name is the link. */}
      <Pressable onPress={open} accessible={false} className="active:opacity-90">
        <View className="h-14 bg-tint opacity-90" />
        <View className="gap-2 px-4 pb-4">
          <View className="-mt-7 flex-row items-end justify-between">
            <View className="rounded-[24px] border-4 border-surface">
              <Avatar name={community.name} shape="squircle" size="lg" color={resolveCommunityColor(community.name)} />
            </View>
            {community.isOwner ? (
              <Chip tone="tint" selected icon={Crown} label="Owner" />
            ) : community.isMember ? (
              <Chip tone="tint" icon={Check} label="Joined" />
            ) : community.isClosed ? (
              // Closed (#196): nobody can join.
              <Chip icon={Lock} label="Closed" />
            ) : (
              <Button size="sm" disabled={isPending} onPress={() => setMember(true)} accessibilityLabel={`Join c/${community.name}`}>
                Join
              </Button>
            )}
          </View>
          <Text onPress={open} accessibilityRole="link" accessibilityLabel={`c/${community.name}`} numberOfLines={1} className="font-display-semibold text-lg text-fg">
            c/{community.name}
          </Text>
          <Text numberOfLines={2} className={community.description ? "font-body text-sm text-fg-muted" : "font-body text-sm text-fg-subtle"}>
            {community.description || "No description yet."}
          </Text>
          <View className="flex-row flex-wrap gap-1.5">
            <Chip
              tone="tint"
              icon={Users}
              label={`${formatCount(community.memberCount)} ${community.memberCount === 1 ? "member" : "members"}`}
            />
            {community.isNsfw && <Chip tone="danger" icon={ShieldAlert} label="NSFW" />}
          </View>
        </View>
      </Pressable>
    </CommunityTheme>
  );
});
