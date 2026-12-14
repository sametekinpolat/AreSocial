import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { User } from "lucide-react-native";
import { TopBar } from "@/components/layout/top-bar";
import { TabScreen } from "@/components/layout/tab-screen";
import { ProfileView } from "@/components/profile/profile-view";
import { Button, EmptyState } from "@/components/ui";
import { useSession } from "@/providers/session";

/**
 * Your own profile, as the web's Profile link. Guests are asked to log in;
 * an account still without a username has no profile page yet (#183).
 */
export default function Profile() {
  const { status, user } = useSession();
  if (status === "signed-in" && user?.username) {
    return (
      <SafeAreaView edges={["top"]} className="flex-1 bg-canvas">
        <TopBar />
        <ProfileView username={user.username} />
      </SafeAreaView>
    );
  }
  return (
    <TabScreen>
      <EmptyState
        icon={User}
        title="Log in to see your profile"
        action={<Button onPress={() => router.push("/login")}>Log in</Button>}
      />
    </TabScreen>
  );
}
