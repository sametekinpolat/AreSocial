import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/tabs";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { LogIn, Plus } from "lucide-react-native";
import { BRAND, LAYOUT } from "@aresocial/shared/design";
import { Avatar, Text } from "@/components/ui";
import { useUnreadCount } from "@/hooks/use-notifications";
import { cx } from "@/lib/cx";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";
import { AccountDrawer } from "./account-drawer";
import { NAV_ITEMS, useCreatePost, type NavItem } from "./nav-items";

const CREATE_SIZE = 56;
const CREATE_RADIUS = 21;

/**
 * The bottom tab bar, as the web's mobile bar: Home and Communities, a
 * raised create button, then Alerts and your avatar, which opens the
 * account drawer (#305). Guests get Home, Communities, create and "Log in".
 * The active tab sits in a soft tinted pill with a bolder icon.
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const unread = useUnreadCount();
  const { status, user } = useSession();
  const member = status === "signed-in";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const items = state.routes
    .map((route, index) => ({
      route,
      index,
      item: NAV_ITEMS.find((i) => i.tab === route.name),
    }))
    .filter((entry): entry is typeof entry & { item: NavItem } => !!entry.item)
    .filter(({ item }) => member || item.tab !== "notifications");
  const half = Math.ceil(items.length / 2);

  const renderTab = ({ route, index, item }: (typeof items)[number]) => {
    const focused = index === state.index;
    if (item.tab === "profile") {
      // Signing in returns guests to this screen: the login stack closes over it.
      if (!member) return <TabButton key={route.key} item={LOG_IN} focused={false} badge={0} onPress={() => router.push("/login")} />;
      const name = user?.username ?? user?.name ?? "you";
      return (
        <TabButton
          key={route.key}
          item={item}
          focused={focused}
          badge={0}
          avatar={{ name, uri: user?.image }}
          accessibilityLabel="Your account"
          onPress={() => setDrawerOpen(true)}
        />
      );
    }
    const onPress = () => {
      const event = emitter.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <TabButton
        key={route.key}
        item={item}
        focused={focused}
        badge={item.tab === "notifications" ? unread : 0}
        onPress={onPress}
        onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
      />
    );
  };

  return (
    <View accessibilityRole="tablist" className="border-t border-line bg-surface" style={{ paddingBottom: insets.bottom }}>
      <View className="w-full max-w-md flex-row items-stretch self-center px-2" style={{ height: LAYOUT.bottombar }}>
        {items.slice(0, half).map(renderTab)}
        <View className="flex-1 items-center justify-center">
          <CreateButton />
        </View>
        {items.slice(half).map(renderTab)}
      </View>
      {member && <AccountDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />}
    </View>
  );
}

/** The guests' last tab (#305), in place of Profile. */
const LOG_IN: Pick<NavItem, "icon" | "label" | "short"> = { icon: LogIn, label: "Log in", short: "Log in" };

function TabButton({
  item: { icon: Icon, label, short },
  focused,
  badge,
  avatar,
  accessibilityLabel,
  onPress,
  onLongPress,
}: {
  item: Pick<NavItem, "icon" | "label" | "short">;
  focused: boolean;
  /** Unread count; a dot on the icon when above 0 (#163). */
  badge: number;
  /** Shown in place of the icon: your avatar on the account tab (#305). */
  avatar?: { name: string; uri?: string | null };
  accessibilityLabel?: string;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={accessibilityLabel ?? (badge > 0 ? `${label}, ${badge} unread` : label)}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-1 items-center justify-center gap-1 pt-1"
    >
      {({ pressed }) => (
        <>
          <View
            className={cx("h-8 w-14 items-center justify-center rounded-chip", focused && "bg-tint-soft")}
            style={!focused && pressed ? { transform: [{ scale: 0.9 }] } : undefined}
          >
            {avatar ? (
              <Avatar
                name={avatar.name}
                uri={avatar.uri}
                size="xs"
                className={cx("border-2", focused ? "border-tint" : "border-transparent")}
              />
            ) : (
              <Icon size={22} color={focused ? colors["tint-text"] : colors["fg-muted"]} strokeWidth={focused ? 2.4 : 2} />
            )}
            {badge > 0 && (
              <View className="absolute right-2.5 top-0.5 min-w-4 items-center rounded-full border-2 border-surface bg-danger px-1">
                <Text className="font-body-bold text-[9px] leading-3 text-white">{badge > 99 ? "99+" : badge}</Text>
              </View>
            )}
          </View>
          <Text
            numberOfLines={1}
            className={cx("font-body-semibold text-[11px] leading-none", focused ? "text-fg" : "text-fg-muted")}
          >
            {short}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** The raised spectrum button in the middle of the bar, ringed in the canvas colour. */
function CreateButton() {
  const createPost = useCreatePost();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create a post"
      onPress={createPost}
      className="-mt-6 rounded-[25px] bg-canvas p-1"
      style={({ pressed }) => ({
        transform: [{ scale: pressed ? 0.9 : 1 }],
        shadowColor: BRAND.iris,
        shadowOpacity: 0.3,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 6,
      })}
    >
      <View style={{ width: CREATE_SIZE, height: CREATE_SIZE }} className="items-center justify-center">
        <Svg width={CREATE_SIZE} height={CREATE_SIZE} style={{ position: "absolute" }}>
          <Defs>
            {/* The web's bg-spectrum: aqua → sky → iris at 120°. */}
            <LinearGradient id="create-spectrum" x1="0" y1="0.2" x2="1" y2="0.8">
              <Stop offset="0" stopColor={BRAND.aqua} />
              <Stop offset="0.45" stopColor={BRAND.sky} />
              <Stop offset="1" stopColor={BRAND.iris} />
            </LinearGradient>
          </Defs>
          <Rect width={CREATE_SIZE} height={CREATE_SIZE} rx={CREATE_RADIUS} fill="url(#create-spectrum)" />
        </Svg>
        {/* White on the spectrum, as on the web. */}
        <Plus size={28} color="#ffffff" strokeWidth={2.6} />
      </View>
    </Pressable>
  );
}
