import { router } from "expo-router";
import { Ban, Bookmark, LogOut, Palette, PenLine, Settings, Trash2 } from "lucide-react-native";
import { Button, Sheet, Text } from "@/components/ui";
import { BUILD_LABEL } from "@/lib/config";
import { useSession } from "@/providers/session";

/** The account menu behind the avatar in the top bar. */
export function AccountSheet({ open, onClose, title }: { open: boolean; onClose: () => void; title: string }) {
  const { signOut } = useSession();
  const go = (href: "/settings" | "/saved" | "/blocked" | "/delete-account" | "/styleguide" | "/editor-spike") => {
    onClose();
    router.push(href);
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Text variant="muted">This phone is listed under Settings → Devices, where you can sign out your other browsers and phones.</Text>
      <Button block variant="soft" icon={Settings} onPress={() => go("/settings")}>
        Settings
      </Button>
      <Button block variant="soft" icon={Bookmark} onPress={() => go("/saved")}>
        Saved
      </Button>
      <Button block variant="soft" icon={Ban} onPress={() => go("/blocked")}>
        Blocked people
      </Button>
      {__DEV__ && (
        <Button block variant="soft" icon={Palette} onPress={() => go("/styleguide")}>
          Open the styleguide
        </Button>
      )}
      {__DEV__ && (
        <Button block variant="soft" icon={PenLine} onPress={() => go("/editor-spike")}>
          Open the editor test
        </Button>
      )}
      <Button
        block
        variant="outline"
        icon={LogOut}
        onPress={() => {
          onClose();
          void signOut();
        }}
      >
        Sign out
      </Button>
      <Button block variant="ghost" icon={Trash2} onPress={() => go("/delete-account")}>
        Delete account
      </Button>
      <Text variant="small" className="text-center">
        AreSocial {BUILD_LABEL}
      </Text>
    </Sheet>
  );
}
