import { User } from "lucide-react-native";
import { router } from "expo-router";
import { TabScreen } from "@/components/layout/tab-screen";
import { Button, EmptyState } from "@/components/ui";
import { useSession } from "@/providers/session";

/** Your own profile. Guests are asked to log in, as on the web. */
export default function Profile() {
  const { status } = useSession();
  return (
    <TabScreen>
      {status === "signed-in" ? (
        <EmptyState
          icon={User}
          title="Profiles are on their way"
          description="Your posts, comments and profile details are coming to the app soon."
        />
      ) : (
        <EmptyState
          icon={User}
          title="Log in to see your profile"
          action={<Button onPress={() => router.push("/login")}>Log in</Button>}
        />
      )}
    </TabScreen>
  );
}
