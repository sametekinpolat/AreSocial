import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Menu, MessageCircle, Search } from "lucide-react-native";
import { LAYOUT } from "@aresocial/shared/design";
import { Logo } from "@/components/brand/logo";
import { useTheme } from "@/theme/theme-provider";
import { useAppShell } from "./app-shell";
import { SearchOverlay } from "@/components/search/search-overlay";
import { Text } from "@/components/ui";
import { useUnreadMessages } from "@/hooks/use-messages";
import { useSession } from "@/providers/session";

/**
 * The top bar of the main screens, as the web's on mobile: ☰ (opens the
 * sidebar) and the logo on the left, Search on the right (#268), which
 * drops the search panel from the top like the web's. Your account and
 * "Log in" are in the bottom bar (#305). Signed in, Messages (#341) sits
 * next to Search with its own count, as on the web's phone layout.
 */
export function TopBar() {
  const { openSidebar } = useAppShell();
  const { colors } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const { status } = useSession();
  const unread = useUnreadMessages();

  return (
    <View className="flex-row items-center justify-between border-b border-line bg-canvas px-2" style={{ height: LAYOUT.topbar }}>
      <View className="flex-row items-center gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          onPress={openSidebar}
          hitSlop={4}
          className="size-10 items-center justify-center rounded-chip active:bg-surface-2"
        >
          <Menu size={22} color={colors.fg} />
        </Pressable>
        <Pressable accessibilityRole="link" accessibilityLabel="AreSocial home" onPress={() => router.navigate("/")} className="ml-1">
          <Logo />
        </Pressable>
      </View>
      <View className="flex-row items-center gap-1 pr-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          onPress={() => setSearchOpen(true)}
          hitSlop={4}
          className="size-10 items-center justify-center rounded-chip active:bg-surface-2"
        >
          <Search size={21} color={colors.fg} />
        </Pressable>
        <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
        {status === "signed-in" && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={unread > 0 ? `Messages, ${unread} unread` : "Messages"}
            onPress={() => router.push("/messages")}
            hitSlop={4}
            className="size-10 items-center justify-center rounded-chip active:bg-surface-2"
          >
            <MessageCircle size={21} color={colors.fg} />
            {unread > 0 && (
              <View className="absolute right-0.5 top-0.5 min-w-4 items-center rounded-full border-2 border-canvas bg-danger px-1">
                <Text className="font-body-bold text-[9px] leading-3 text-white">{unread > 99 ? "99+" : unread}</Text>
              </View>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}
