import { useLocalSearchParams } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { EmailLinkScreen } from "@/components/email-links/email-link-screen";
import { api } from "@/lib/api";

/** The sign-up verification link (`/verify?token=`), opened in the app (#272). */
export default function VerifyEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return (
    <EmailLinkScreen
      token={token}
      title="Verify your email"
      icon={MailCheck}
      description="Confirm this is your email address to finish creating your account."
      action="Verify my email"
      run={async (t) => (await api.auth.emailLinks.verifyEmail(t)).message}
    />
  );
}
