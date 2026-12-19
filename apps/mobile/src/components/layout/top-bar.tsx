import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Menu, Search } from "lucide-react-native";
import { LAYOUT } from "@aresocial/shared/design";
import { Logo } from "@/components/brand/logo";
import { useTheme } from "@/theme/theme-provider";
import { useAppShell } from "./app-shell";
import { SearchOverlay } from "@/components/search/search-overlay";

/**
 * The top bar of the main screens, as the web's on mobile: ☰ (opens the
 * sidebar) and the logo on the left, Search on the right (#268), which
 * drops the search panel from the top like the web's. Your account and
 * "Log in" are in the bottom bar (#305).
 */
export function TopBar() {
  const { openSidebar } = useAppShell();
  const { colors } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);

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
      </View>
    </View>
  );
}
