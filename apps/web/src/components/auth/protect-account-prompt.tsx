import { cookies } from "next/headers";
import { ProtectAccountCard } from "@/components/auth/protect-account-card";
import { shouldSuggestTwoFactor } from "@/lib/services/two-factor";
import { TWO_FACTOR_PROMPT_COOKIE } from "@/lib/two-factor/prompt-cookie";

/**
 * "Protect your account" for community moderators and verified staff
 * without two-factor authentication (#349), until they dismiss it. Global
 * moderators get the set-up prompt on /moderation instead.
 */
export async function ProtectAccountPrompt({ userId }: { userId: string }) {
  if ((await cookies()).get(TWO_FACTOR_PROMPT_COOKIE)?.value === userId) return null;
  return (await shouldSuggestTwoFactor(userId)) ? <ProtectAccountCard userId={userId} /> : null;
}
