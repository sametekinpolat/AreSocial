import { View } from "react-native";
import { Link } from "expo-router";
import { LogOut, Sparkles } from "lucide-react-native";
import { AuthHeader } from "@/components/layout/auth-header";
import { Avatar, Button, Screen, SectionCard, Text } from "@/components/ui";
import { useSession } from "@/providers/session";

/** Signed-in home. A placeholder until the feed screens arrive (#163). */
export default function Home() {
  const { user, signOut } = useSession();
  const handle = `u/${user?.username ?? ""}`;
  return (
    <Screen>
      <AuthHeader title="You're in" description="The feed, communities and posts come next." />
      <SectionCard icon={Sparkles} title="Signed in" description="This phone is listed under Settings → Devices on the web.">
        <View className="flex-row items-center gap-3">
          <Avatar name={handle} uri={user?.image} />
          <View className="flex-1">
            <Text variant="strong">{user?.name || handle}</Text>
            <Text variant="small">{handle}</Text>
          </View>
        </View>
      </SectionCard>
      <Button block variant="outline" icon={LogOut} onPress={signOut}>
        Sign out
      </Button>
      {__DEV__ && (
        <Link href="/styleguide" asChild>
          <Text variant="small" accessibilityRole="link" className="text-center">
            Open the styleguide
          </Text>
        </Link>
      )}
    </Screen>
  );
}
