/**
 * What an account has to do before anything else (#469): the one rule behind
 * the proxy's redirects, `withApi` and `requireViewer`. No Prisma here, so
 * the proxy can import it.
 */

export type AccountGate = "deletion" | "set-password" | "choose-username";

/** Fields both a session's user and a User row have. */
export type GatedAccount = {
  deletionScheduledAt?: Date | string | null;
  mustSetPassword?: boolean | null;
  mustChooseUsername?: boolean | null;
};

/** The step this account has to do first, or null. Deletion comes before onboarding. */
export function accountGate(account: GatedAccount): AccountGate | null {
  if (account.deletionScheduledAt) return "deletion";
  if (account.mustSetPassword) return "set-password";
  if (account.mustChooseUsername) return "choose-username";
  return null;
}

/** What a route or action allows although the account still has a step to do. */
export type GateOptions = {
  /** Works while the account waits for deletion (#144), whatever else it has to do. */
  allowPendingDeletion?: boolean;
  /** Works before a password is set or a username chosen (#81, #140). */
  allowIncompleteOnboarding?: boolean;
};

/** The step that refuses this account here, or null when it may go on. */
export function refusingGate(account: GatedAccount, options: GateOptions = {}): AccountGate | null {
  const gate = accountGate(account);
  const allowed = gate === "deletion" ? options.allowPendingDeletion : options.allowIncompleteOnboarding;
  return allowed ? null : gate;
}

/** The web's screen for each step. */
export const GATE_PAGES: Record<AccountGate, string> = {
  deletion: "/account-deletion",
  "set-password": "/onboarding/set-password",
  "choose-username": "/onboarding/username",
};

const ONBOARDING = { code: "ONBOARDING_REQUIRED", error: "Finish setting up your account first." } as const;

/** What a refused account is told, by the API and the web. */
export const GATE_ERRORS = {
  deletion: {
    code: "ACCOUNT_DELETION_PENDING",
    error: "Your account is scheduled for deletion. Cancel the deletion to use AreSocial again.",
  },
  "set-password": ONBOARDING,
  "choose-username": ONBOARDING,
} as const satisfies Record<AccountGate, { code: string; error: string }>;
