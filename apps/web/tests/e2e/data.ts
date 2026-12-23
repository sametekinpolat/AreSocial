/**
 * Fixed e2e test data, shared by the seed script and the specs.
 * These accounts exist only in the throwaway `arel_e2e` database.
 */
export const E2E_PASSWORD = "e2e-Correct-Horse-Battery-91";

export const USERS = {
  /** Owns COMMUNITY. */
  owner: { username: "e2e_owner", email: "owner@e2e.test", name: "Olive Owner" },
  /** Member of COMMUNITY, no moderation rights. */
  member: { username: "e2e_member", email: "member@e2e.test", name: "Max Member" },
  /** Not in COMMUNITY. */
  outsider: { username: "e2e_outsider", email: "outsider@e2e.test", name: "Oscar Outsider" },
  /** Global moderator (platform admin). */
  admin: { username: "e2e_admin", email: "admin@e2e.test", name: "Ada Admin" },
} as const;

export type UserKey = keyof typeof USERS;

/**
 * Provisioned with a temporary password, like the seeded admin: must set a
 * new one before anything else. Kept out of USERS because auth.setup logs
 * those in, and signing in here sends the account to set-password.
 */
export const PROVISIONED = { username: "e2e_provisioned", email: "provisioned@e2e.test", name: "Pia Provisioned" };

/**
 * Has a username from before the rules in #140 ("Explorer One!"), so it must
 * choose a new one after signing in. Kept out of USERS for the same reason.
 */
export const RENAME_REQUIRED = { username: "E2E Explorer!", email: "explorer@e2e.test", name: "Ezra Explorer" };

/**
 * Accounts for the two-factor tests (#349), kept out of USERS because
 * turning 2FA on or off ends sessions, and some need a code to sign in.
 */
export const TWO_FACTOR_NEW = { username: "e2e_2fa_new", email: "2fa-new@e2e.test", name: "Nia New" };
/** Email codes only. */
export const TWO_FACTOR_EMAIL = { username: "e2e_2fa_email", email: "2fa-email@e2e.test", name: "Emre Email" };
/** Authenticator app, with TWO_FACTOR_RECOVERY_CODES. */
export const TWO_FACTOR_RECOVERY = { username: "e2e_2fa_recovery", email: "2fa-recovery@e2e.test", name: "Remy Recovery" };
export const TWO_FACTOR_RECOVERY_CODES = ["k7m2p-x9q4w", "h3n8r-v6t2y"];
/** Lost every code, so a moderator resets it. */
export const TWO_FACTOR_LOCKED_OUT = { username: "e2e_2fa_locked", email: "2fa-locked@e2e.test", name: "Lara Locked" };
/** A global moderator who hasn't set up an authenticator app. */
export const MODERATOR_WITHOUT_2FA = { username: "e2e_2fa_mod", email: "2fa-mod@e2e.test", name: "Mo Moderator" };

export const COMMUNITY = { name: "e2e_club", description: "Seeded community for e2e tests" };
export const WELCOME_POST = { title: "Welcome to e2e_club", body: "Seeded post for e2e tests." };
/** A post with one photo (#109). The photo's file isn't stored, only its row. */
export const PHOTO_POST = { title: "A photo from e2e_club", body: "Seeded photo post.", alt: "Seeded whiteboard photo" };

export const storageStatePath = (user: UserKey) => `playwright/.auth/${user}.json`;

/**
 * Global moderators need an authenticator app (#348). The seeded admin has
 * one, and this browser is remembered for it, so signing in needs only the
 * password. The cookie holds this token; the database only its hash.
 */
export const ADMIN_TRUSTED_DEVICE_TOKEN = "e2e-admin-remembered-browser-token-0123456789";
export const ADMIN_TOTP_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
