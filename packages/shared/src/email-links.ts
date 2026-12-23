/**
 * The confirm step of emailed links that change an account (#393): a new
 * contact or university address, or a staff title. Opening a link only
 * shows it; the account that asked for it confirms, and anyone holding the
 * link can refuse it. The web and the app show the same states and wording.
 */

/** What a link would change, and whether the person looking is the account that asked. */
export type EmailLinkDetails = {
  /** The account that asked; null when it has no username yet. */
  username: string | null;
  /** The address the link was sent to. */
  email: string;
  /** Signed in as the account that asked. Only that account can confirm. */
  yours: boolean;
} & ({ kind: "contact" | "membership" } | { kind: "staff"; title: string });

export type EmailLinkText = {
  heading: string;
  description: string;
  /** What is being confirmed, one line each. */
  rows: { label: string; value: string }[];
  /** The confirm button. */
  action: string;
  /** Heading and text once confirmed. */
  doneHeading: string;
  done: string;
};

/** "u/ada", or a stand-in while the account has no username. */
export const linkAccountName = (username: string | null) => (username ? `u/${username}` : "the account that asked");

export function emailLinkText(link: EmailLinkDetails): EmailLinkText {
  const who = linkAccountName(link.username);
  const account = { label: "Account", value: who };
  switch (link.kind) {
    case "contact":
      return {
        heading: "Confirm your new email",
        description: `Once confirmed, ${who} signs in with this address and gets its emails there.`,
        rows: [account, { label: "New email", value: link.email }],
        action: "Confirm email",
        doneHeading: "Email updated",
        done: `You'll sign in with ${link.email} from now on.`,
      };
    case "membership":
      return {
        heading: "Confirm your university email",
        description: `Once confirmed, this is the university email of ${who}.`,
        rows: [account, { label: "New university email", value: link.email }],
        action: "Confirm email",
        doneHeading: "Email updated",
        done: `Your university email is now ${link.email}.`,
      };
    case "staff":
      return {
        heading: "Confirm your staff title",
        description: `Once confirmed, the profile, posts and comments of ${who} show this title.`,
        rows: [account, { label: "Title", value: link.title }, { label: "Staff email", value: link.email }],
        action: "Confirm my title",
        doneHeading: "Staff email confirmed",
        done: `Your profile, posts and comments now show the title ${link.title}.`,
      };
  }
}

export const EMAIL_LINK_TEXT = {
  badHeading: "That link didn't work",
  missingToken: "This link is missing its token.",
  refuse: "I didn't ask for this",
  refusedHeading: "Request cancelled",
  refused: "Nothing was changed, and the link no longer works.",
  logIn: (username: string | null) => (username ? `Log in as u/${username} to confirm` : "Log in to confirm"),
  otherAccount: (username: string | null) =>
    `You're logged in to another account. Log in as ${linkAccountName(username)} to confirm this.`,
} as const;

/* ── The sign-up link (#397) ──────────────────────────────────────────────── */

/** What a sign-up link is for, before anything changes. */
export type SignUpLinkDetails = {
  /** The account it verifies; null only for old accounts without one. */
  username: string | null;
  /** The account is verified already: there is nothing left to confirm. */
  verified: boolean;
  /** Opened where the sign-up was made: no password needed. */
  sameDevice: boolean;
};

export const SIGN_UP_LINK_TEXT = {
  heading: "Verify your email",
  description: (username: string | null) =>
    username
      ? `This link verifies the account u/${username}. Enter its password to finish signing up.`
      : "Enter your account's password to finish signing up.",
  sameDeviceDescription: (username: string | null) =>
    username ? `This link verifies the account u/${username} and logs you in.` : "This link verifies your account and logs you in.",
  sameDeviceAction: "Verify my email",
  password: "Password",
  forgot: "Forgot your password?",
  action: "Verify and log in",
  refuse: "I didn't sign up",
  refusedHeading: "Sign-up cancelled",
  refused: "The account was deleted, and the link no longer works. You can still sign up with this address yourself.",
  cannotRefuse: "This account can't be cancelled here any more.",
  verifiedHeading: "You're verified",
  verified: "Your email is verified. Log in to continue.",
  alreadyVerified: "Your email was already verified. Log in to continue.",
  wrongPassword:
    "That isn't this account's password. If you don't recognise the username, someone else may have signed up with your address: choose “I didn't sign up”.",
} as const;
