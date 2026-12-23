import { useLocalSearchParams } from "expo-router";
import { EmailLinkConfirmScreen } from "@/components/email-links/email-link-confirm-screen";
import { api } from "@/lib/api";

/** A university staff verification link (`/verify-staff?token=`), opened in the app (#138, #272, #393). */
export default function VerifyStaffScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { checkStaff, verifyStaff, refuseStaff } = api.auth.emailLinks;
  return <EmailLinkConfirmScreen token={token} title="Confirm staff title" check={checkStaff} confirm={verifyStaff} refuse={refuseStaff} />;
}
