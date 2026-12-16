import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Menu, Search } from "lucide-react-native";
import { LAYOUT } from "@aresocial/shared/design";
import { Logo } from "@/components/brand/logo";
import { Avatar, Button } from "@/components/ui";
import { useSession } from "@/providers/session";
import { useTheme } from "@/theme/theme-provider";
import { AccountSheet } from "./account-sheet";
import { useAppShell } from "./app-shell";
import { SearchOverlay } from "@/components/search/search-overlay";

/**
 * The top bar of the main screens, as the web's on mobile: ☰ (opens the
 * sidebar) and the logo on the left, the account button or "Log in" on the
 * right, with Search before it (#268), which drops the search panel from
 * the top like the web's. The theme switch joins it when the app has it.
 */
export function TopBar() {
  const { status, user } = useSession();
  const { openSidebar } = useAppShell();
  const { colors } = useTheme();
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const handle = user?.username ? `u/${user.username}` : "Your account";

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
      <View className="flex-row items-center gap-1">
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
        {status === "signed-in" ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account menu"
              onPress={() => setAccountOpen(true)}
              hitSlop={6}
              className="pr-2"
            >
              <Avatar name={handle} uri={user?.image} size="sm" />
            </Pressable>
            <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} title={handle} />
          </>
        ) : (
          <Button size="sm" className="mr-2" onPress={() => router.push("/login")}>
            Log in
          </Button>
        )}
      </View>
    </View>
  );
}
