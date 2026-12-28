import type { Session } from "next-auth";
import { auth } from "@/auth";
import { accountGate, GATE_ERRORS, refusingGate, type GateOptions } from "@/lib/account-gate";
import { fail, type ServiceFail } from "@/lib/services/result";
import type { CurrentSession } from "@/lib/services/sessions";

/**
 * Who is asking, for server actions and the cookie routes under `/api`
 * (#469). They use these instead of `auth()`, so an account that waits for
 * deletion or hasn't finished onboarding is stopped here as it is in
 * `withApi`. tests/unit/action-viewer.test.ts checks that they do.
 */

type User = Session["user"];

export type Viewer = {
  user: User;
  userId: string;
  /** This browser's session (#266). */
  current: CurrentSession;
  refused?: undefined;
};
type Refused = {
  user?: undefined;
  userId?: undefined;
  current?: undefined;
  /** What to answer; fits every action's error shape. */
  refused: ServiceFail;
  /** For routes: 401 when signed out, 403 when the account has a step to do first. */
  status: 401 | 403;
};

/** The signed-in viewer, or `refused` with `signedOut` or the step the account has to do first. */
export async function requireViewer(signedOut: string, options: GateOptions = {}): Promise<Viewer | Refused> {
  const user = (await auth())?.user;
  if (!user?.id) return { refused: fail("FORBIDDEN", signedOut), status: 401 };
  const gate = refusingGate(user, options);
  if (gate) return { refused: fail("FORBIDDEN", GATE_ERRORS[gate].error), status: 403 };
  return { user, userId: user.id, current: user.sessionId ? { kind: "web", id: user.sessionId } : null };
}

/** For reads that guests can use too: an account with a step to do first reads as a guest. */
export async function optionalViewer(): Promise<{ user: User } | null> {
  const user = (await auth())?.user;
  return user?.id && !accountGate(user) ? { user } : null;
}
