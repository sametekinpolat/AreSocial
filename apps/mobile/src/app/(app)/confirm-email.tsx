import { useLocalSearchParams } from "expo-router";
import { EmailLinkConfirmScreen } from "@/components/email-links/email-link-confirm-screen";
import { api } from "@/lib/api";

/** An email change link (`/confirm-email?token=`), opened in the app (#272, #393). */
export default function ConfirmEmailScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { checkEmail, confirmEmail, refuseEmail } = api.auth.emailLinks;
  return <EmailLinkConfirmScreen token={token} title="Confirm email" check={checkEmail} confirm={confirmEmail} refuse={refuseEmail} />;
}
