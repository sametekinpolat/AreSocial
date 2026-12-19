import { useLocalSearchParams } from "expo-router";
import { GraduationCap } from "lucide-react-native";
import { EmailLinkScreen } from "@/components/email-links/email-link-screen";
import { api } from "@/lib/api";

/** A university staff verification link (`/verify-staff?token=`), opened in the app (#138, #272). */
export default function VerifyStaffScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return (
    <EmailLinkScreen
      token={token}
      title="Verify your staff title"
      icon={GraduationCap}
      description="Confirm this staff email to show your university title on your profile."
      action="Verify my title"
      run={async (t) => (await api.auth.emailLinks.verifyStaff(t)).message}
    />
  );
}
