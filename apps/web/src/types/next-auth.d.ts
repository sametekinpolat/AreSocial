import type { SignInTwoFactorNote } from "@/lib/mail";
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username?: string;
      mustSetPassword?: boolean;
      mustChooseUsername?: boolean;
      /** ISO time of the final deletion, while the account waits for it (#144). */
      deletionScheduledAt?: string;
      /** When this session signed in with a linked provider (ms), for confirming deletion (#144). */
      oauthSignedInAt?: number;
      /** This browser's WebSession id (#266): "This device", and the session password changes keep. */
      sessionId?: string;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    username?: string;
    mustSetPassword?: boolean;
    mustChooseUsername?: boolean;
    /** Set by the "two-factor" provider (#348): said in the new sign-in email. Never stored in the token. */
    twoFactorNote?: SignInTwoFactorNote;
    /** The account's sessionVersion when the sign-in was checked (#396). */
    sessionVersion?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    username?: string;
    mustSetPassword?: boolean;
    /** The username broke the rules added in #140; refreshed from the database. */
    mustChooseUsername?: boolean;
    /** The account's sessionVersion this token was issued or last confirmed for. */
    sessionVersion?: number;
    /** When sessionVersion was last compared with the database (ms). */
    checkedAt?: number;
    /** ISO time of the final deletion while one is pending (#144); refreshed from the database. */
    deletionScheduledAt?: string;
    /** When this session signed in with a linked provider (ms); unset for passwords. */
    oauthSignedInAt?: number;
    /** WebSession id (#266), set at sign-in. Tokens without one are refused. */
    sid?: string;
  }
}
