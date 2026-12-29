import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ban, Bookmark, Download, LogOut, Palette, PenLine, Settings, Shield } from "lucide-react-native";
import { inlineBadge } from "@aresocial/shared/badges";
import { LegalLinks } from "@/components/auth/legal-links";
import { SourceCredit } from "@/components/layout/source-credit";
import { ThemeSwitch } from "@/components/settings/theme-switch";
import { Avatar, MenuItem, Sheet, Text, UserBadge, useToast } from "@/components/ui";
import { useProfile } from "@/hooks/use-profile";
import { useAppUpdate } from "@/lib/app-update";
import { BUILD_LABEL } from "@/lib/config";
import { openOutside } from "@/lib/links";
import { useSession } from "@/providers/session";

type Href = "/moderation" | "/settings" | "/saved" | "/blocked" | "/profile" | "/styleguide" | "/editor-spike";

/**
 * The account drawer behind the avatar tab (#305), as the web's on phones:
 * your profile, the account pages, the theme, Sign out, then the policies and the source.
 * Delete account is only in Settings.
 */
export function AccountDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, signOut } = useSession();
  const { downloadUrl } = useAppUpdate();
  const toast = useToast();
  const go = (href: Href) => {
    onClose();
    router.navigate(href);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Your account" header={<ProfileHeader onPress={() => go("/profile")} />}>
      <View>
        <MenuItem icon={Bookmark} label="Saved" onPress={() => go("/saved")} />
        {user?.isGlobalModerator && <MenuItem icon={Shield} label="Mod tools" onPress={() => go("/moderation")} />}
        <MenuItem icon={Settings} label="Settings" onPress={() => go("/settings")} />
        <MenuItem icon={Ban} label="Blocked people" onPress={() => go("/blocked")} />
        {__DEV__ && <MenuItem icon={Palette} label="Open the styleguide" onPress={() => go("/styleguide")} />}
        {__DEV__ && <MenuItem icon={PenLine} label="Open the editor test" onPress={() => go("/editor-spike")} />}
      </View>
      <ThemeSwitch />
      <MenuItem
        icon={LogOut}
        label="Sign out"
        onPress={() => {
          onClose();
          void signOut();
        }}
      />
      <View className="gap-2 border-t border-line pt-4">
        <LegalLinks />
        {downloadUrl && (
          <MenuItem
            icon={Download}
            label="Get the new version"
            onPress={() => {
              onClose();
              void openOutside(downloadUrl).catch(() => toast("Couldn't open the download page. Try again.", "danger"));
            }}
          />
        )}
        <Text variant="small" className="text-center">
          AreSocial {BUILD_LABEL}
        </Text>
        <SourceCredit />
      </View>
    </Sheet>
  );
}

/** Avatar, name, handle and staff title; opens your profile. */
function ProfileHeader({ onPress }: { onPress: () => void }) {
  const { user } = useSession();
  const username = user?.username ?? "";
  const badge = inlineBadge(useProfile(username).data?.badges ?? []);
  const handle = `u/${username}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${user?.name || handle}, view your profile`}
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-control p-1 active:bg-surface-2"
    >
      <Avatar name={username || user?.name || "you"} uri={user?.image} size="md" />
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-1.5">
          <Text variant="heading" numberOfLines={1} className="shrink">
            {user?.name || handle}
          </Text>
          {badge && <UserBadge badge={badge} />}
        </View>
        <Text variant="muted" numberOfLines={1}>
          {handle}
        </Text>
      </View>
    </Pressable>
  );
}
