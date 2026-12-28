import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth-redirect";
import { DeleteAccountForm } from "@/components/settings/delete-account";
import { getDeletionPlan } from "@/lib/services/account-deletion";
import { linkedSignInProviders } from "@/lib/services/sign-in-methods";
import { ACCOUNT_DELETION } from "@aresocial/shared/validations/account-deletion";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete account" };

/** Settings → Account → Delete account (#144). */
export default async function DeleteAccountPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(loginHref("/settings/account/delete"));
  const plan = await getDeletionPlan(userId);
  if (!plan.ok) redirect("/settings/account");

  const signedInAt = session.user.oauthSignedInAt;
  // The server re-checks this when the form is sent.
  // eslint-disable-next-line react-hooks/purity -- a request-time check, not a render value
  const recentlySignedIn = !!signedInAt && Date.now() - signedInAt < ACCOUNT_DELETION.reauthMinutes * 60_000;
  // Accounts without a password confirm by signing in again with one of these.
  const reauthProviders = plan.data.hasPassword ? [] : await linkedSignInProviders(userId);
  return <DeleteAccountForm plan={plan.data} recentlySignedIn={recentlySignedIn} reauthProviders={reauthProviders} />;
}
