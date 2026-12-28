import { Pressable, ScrollView, View } from "react-native";
import { router, usePathname, type Href } from "expo-router";
import { Plus } from "lucide-react-native";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { isPathWithin } from "@aresocial/shared/format";
import { Logo } from "@/components/brand/logo";
import { Avatar, Button, Text } from "@/components/ui";
import { useMyCommunities } from "@/hooks/use-my-communities";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";
import { TAB_HREF, useCreatePost, useNavItems, type NavItem } from "./nav-items";

/**
 * The sidebar, as the web's (opened from ☰): the logo, "Feeds" (the main
 * destinations), "Create post", then "My communities" for members.
 */
export function SidebarContent({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  const communities = useMyCommunities().data ?? [];
  const createPost = useCreatePost();
  const items = useNavItems();

  const go = (href: Href) => {
    onNavigate();
    router.navigate(href);
  };

  return (
    <View className="flex-1">
      <View className="border-b border-line px-5 py-4">
        <Logo />
      </View>
      <ScrollView contentContainerClassName="gap-1 p-3" showsVerticalScrollIndicator={false}>
        <SectionLabel>Feeds</SectionLabel>
        {items.map((item) => (
          <FeedLink key={item.tab} item={item} active={isActive(item, pathname)} onPress={() => go(TAB_HREF[item.tab])} />
        ))}

        <Button
          block
          icon={Plus}
          className="mt-3"
          onPress={() => {
            onNavigate();
            createPost();
          }}
        >
          Create post
        </Button>

        {communities.length > 0 && (
          <View className="mt-5 gap-0.5">
            <SectionLabel>My communities</SectionLabel>
            {communities.map(({ name }) => {
              const href = `/communities/${name}`;
              const active = isPathWithin(pathname, href);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="link"
                  accessibilityState={{ selected: active }}
                  onPress={() => go({ pathname: "/communities/[name]", params: { name } })}
                  className={cx(
                    "flex-row items-center gap-3 rounded-[14px] px-2 py-1.5 active:bg-surface-2",
                    active && "bg-surface-2",
                  )}
                >
                  <Avatar name={name} shape="squircle" size="sm" color={resolveCommunityColor(name)} />
                  <Text numberOfLines={1} className={cx("flex-1 font-body-medium text-sm", active ? "text-fg" : "text-fg-muted")}>
                    c/{name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function isActive(item: NavItem, pathname: string) {
  return item.tab === "index" ? pathname === "/" : pathname === TAB_HREF[item.tab];
}

function SectionLabel({ children }: { children: string }) {
  return <Text className="px-3 pb-1 pt-1 font-body-bold text-xs uppercase tracking-[1.4px] text-fg-subtle">{children}</Text>;
}

function FeedLink({ item: { icon: Icon, label }, active, onPress }: { item: NavItem; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={cx("h-11 flex-row items-center gap-3 rounded-[14px] px-3", active ? "bg-tint-soft" : "active:bg-surface-2")}
    >
      <Icon size={20} color={active ? colors["tint-text"] : colors["fg-muted"]} strokeWidth={active ? 2.4 : 2} />
      <Text className={cx("flex-1 font-body-semibold text-[15px]", active ? "text-fg" : "text-fg-muted")}>{label}</Text>
    </Pressable>
  );
}
