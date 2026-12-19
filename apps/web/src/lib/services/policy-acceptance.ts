import type { PolicyKind, Prisma } from "@/generated/prisma/client";
import { POLICY_VERSIONS } from "@/content/legal";
import { PREFERENCE_KEYS } from "@aresocial/shared/preferences";

/** Each policy a user accepts, with the version that is current now (#307). */
export function currentPolicies(): { policy: PolicyKind; version: string }[] {
  return [
    { policy: "TERMS", version: POLICY_VERSIONS.terms },
    { policy: "PRIVACY", version: POLICY_VERSIONS.privacy },
  ];
}

/**
 * Records a new account's sign-up choices (#308), inside the sign-up's own
 * transaction: one PolicyAcceptance row per policy at its current version,
 * and the platform-update emails choice with its first PreferenceChange row.
 * Where they came from is the sign-up's ContentOrigin row.
 */
export async function recordSignUpChoices(
  tx: Prisma.TransactionClient,
  userId: string,
  choices: { platformUpdateEmails: boolean }
): Promise<void> {
  await tx.policyAcceptance.createMany({ data: currentPolicies().map((p) => ({ userId, ...p })) });
  await tx.userPreference.create({ data: { userId, platformUpdateEmails: choices.platformUpdateEmails } });
  await tx.preferenceChange.create({
    data: { userId, key: PREFERENCE_KEYS.platformUpdateEmails, value: choices.platformUpdateEmails },
  });
}
