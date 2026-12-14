import { useLocalSearchParams } from "expo-router";
import { ProfileView } from "@/components/profile/profile-view";

/** Someone's profile (#163). The screen lives in ProfileView, which the Profile tab shares. */
export default function ProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <ProfileView username={username} />;
}
