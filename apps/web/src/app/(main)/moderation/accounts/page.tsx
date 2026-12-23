import type { Metadata } from "next";
import { AccountsScreen } from "@/components/moderation/accounts-screen";
import { TwoFactorPrompt } from "@/components/moderation/two-factor-prompt";
import { globalModeratorPage } from "@/lib/moderation/page-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Accounts" };

/** Help with one account (#349): resetting two-factor authentication. Global moderators only. */
export default async function AccountsPage() {
  const { ready } = await globalModeratorPage("/moderation/accounts");
  return ready ? <AccountsScreen /> : <TwoFactorPrompt />;
}
