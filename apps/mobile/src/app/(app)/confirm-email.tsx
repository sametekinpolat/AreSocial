import { useLocalSearchParams } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { EmailLinkScreen } from "@/components/email-links/email-link-screen";
import { api } from "@/lib/api";

/** An email change link (`/confirm-email?token=`), opened in the app (#272). */
export default function ConfirmEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return (
    <EmailLinkScreen
      token={token}
      title="Confirm your new email"
      icon={MailCheck}
      description="Your account switches to this address once you confirm."
      action="Confirm email"
      run={async (t) => {
        const result = await api.auth.emailLinks.confirmEmail(t);
        return result.kind === "membership"
          ? `Your university email is now ${result.email}.`
          : `You'll sign in with ${result.email} from now on.`;
      }}
    />
  );
}
