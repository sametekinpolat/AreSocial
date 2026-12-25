"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "next-auth";
import { __NEXTAUTH, getSession, SessionContext, SessionProvider as Provider, useSession } from "next-auth/react";
import { signedOutMessage, type SignedOutReason } from "@aresocial/shared/sessions";
import { AUTH_LIMITS } from "@aresocial/shared/validations/auth";
import { toast } from "@/components/ui/toast";
import { parseSignedOutMarker, SIGNED_OUT_COOKIE } from "@/lib/signed-out";
import { isUncheckedSession } from "@/lib/unchecked-session";

/** Refetch on its own as often as the server rechecks the session version. */
const REFETCH_S = AUTH_LIMITS.sessionRecheckMinutes * 60;
/** Without the Cookie Store API, how often a visible page looks for the marker. */
const MARKER_POLL_MS = 1500;
/** At most one focus check this often, however often the window is focused. */
const FOCUS_CHECK_MS = 5_000;
const CHANNEL = "aresocial-session";
/** How soon to ask again when there was no answer about the session, plus up to half as much, so tabs spread out. */
const RECHECK_MS = 10_000;
/** The longest `update()` waits for the check after a page load. */
const UPDATE_WAIT_MS = 5_000;

type SessionValue = NonNullable<React.ContextType<NonNullable<typeof SessionContext>>>;

/** Tells LastKnownSession which session the server rendered the page with. */
const RememberSession = createContext<(session: Session) => void>(() => {});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider refetchInterval={REFETCH_S}>
      <LastKnownSession>
        <SignedOutWatch />
        {children}
      </LastKnownSession>
    </Provider>
  );
}

/**
 * The session as the server just read it, for the pages below: they start
 * with it instead of "loading" until the browser's own check answers (#423).
 * It adds to the one SessionProvider in the root layout. Don't nest a second
 * next-auth provider instead: they share one state, and the inner one misses
 * a session that ends.
 */
export function ServerSession({ session, children }: { session: Session | null; children: React.ReactNode }) {
  const value = useContext(SessionContext!)!;
  const remember = useContext(RememberSession);
  useEffect(() => {
    if (session) remember(session);
  }, [session, remember]);
  return (
    <SessionContext.Provider value={value.status === "loading" ? withSession(value, session) : value}>
      {children}
    </SessionContext.Provider>
  );
}

const withSession = (value: SessionValue, session: Session | null): SessionValue =>
  session
    ? { update: value.update, data: session, status: "authenticated" }
    : { update: value.update, data: null, status: "unauthenticated" };

/** The session according to the server, null when there is none, or undefined when there was no answer. */
async function askServer(): Promise<Session | null | undefined> {
  try {
    const response = await fetch(`${__NEXTAUTH.basePath}/session`);
    if (!response.ok) return undefined;
    const session = (await response.json()) as Session | null;
    return isUncheckedSession(session) ? undefined : session;
  } catch {
    return undefined;
  }
}

/** A fresh answer for this tab, as if another tab had asked: without waking the others. */
const refetch = () => void __NEXTAUTH._getSession({ event: "storage" });

/**
 * Keeps `useSession` on the last session the server confirmed for as long as
 * nothing better is known: the server couldn't check it (#388), or next-auth
 * says there is none, which is also what it says when its request failed
 * (#423). It asks again until there is an answer, and only a real "no
 * session" signs the page out. The server checks every request itself, so
 * this only decides what the page looks like.
 */
function LastKnownSession({ children }: { children: React.ReactNode }) {
  const value = useContext(SessionContext!)! as SessionValue;
  const [known, setKnown] = useState<Session | null>(null);
  const unchecked = isUncheckedSession(value.data);
  if (value.data && !unchecked && known !== value.data) setKnown(value.data);
  const doubted = value.status === "unauthenticated" && known !== null;

  useEffect(() => {
    if (!unchecked && !doubted) return;
    let stopped = false;
    const ask = async () => {
      if (unchecked) return refetch();
      const answer = await askServer();
      if (stopped || answer === undefined) return;
      if (answer) refetch();
      else setKnown(null);
    };
    const askIfVisible = () => {
      if (document.visibilityState === "visible") void ask();
    };
    if (doubted) void ask();
    const timer = setInterval(askIfVisible, RECHECK_MS * (1 + Math.random() / 2));
    document.addEventListener("visibilitychange", askIfVisible);
    window.addEventListener("online", askIfVisible);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", askIfVisible);
      window.removeEventListener("online", askIfVisible);
    };
  }, [unchecked, doubted]);

  // next-auth ignores update() while it is loading. The page can look signed
  // in by then, so wait for the check instead of dropping the change.
  const latest = useRef(value);
  const waiting = useRef<(() => void)[]>([]);
  useEffect(() => {
    latest.current = value;
    if (value.status !== "loading") waiting.current.splice(0).forEach((go) => go());
  }, [value]);
  const update = useCallback(async (data?: unknown) => {
    if (latest.current.status === "loading") {
      await new Promise<void>((resolve) => {
        waiting.current.push(resolve);
        setTimeout(resolve, UPDATE_WAIT_MS);
      });
    }
    return latest.current.update(data);
  }, []);

  const shown: SessionValue = known
    ? { update, data: known, status: "authenticated" }
    : unchecked || value.status === "loading"
      ? { update, data: null, status: "loading" }
      : { update, data: null, status: "unauthenticated" };
  return (
    <RememberSession.Provider value={setKnown}>
      <SessionContext.Provider value={shown}>{children}</SessionContext.Provider>
    </RememberSession.Provider>
  );
}

/** Reads and clears the marker the server sets on a request whose session had ended. */
function takeMarker(): SignedOutReason | null | undefined {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${SIGNED_OUT_COOKIE}=`));
  if (!entry) return undefined;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SIGNED_OUT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  return parseSignedOutMarker(decodeURIComponent(entry.slice(SIGNED_OUT_COOKIE.length + 1)));
}

type CookieStoreLike = {
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
};

/**
 * Switches the page to signed-out as soon as the server ends the session
 * elsewhere (#303): the password changed in the app, or this browser was
 * signed out from Settings → Devices.
 *
 * Any request that reaches the server with the ended session (an action,
 * an API call, the session refetch) comes back with a marker cookie naming
 * the reason, so nothing asks the server twice. On the marker: one message,
 * the session state refetched (the shell renders signed-out), the server
 * parts of the page re-rendered, and the other tabs told. Errors that
 * aren't an ended session (network, rate limits) never set the marker.
 */
function SignedOutWatch() {
  const router = useRouter();
  const { status } = useSession();
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);

    const show = (reason: SignedOutReason | null) => {
      toast.error(signedOutMessage(reason));
      router.refresh();
    };

    const check = () => {
      const reason = takeMarker();
      if (reason === undefined) return;
      show(reason);
      channel?.postMessage({ reason });
      // Every tab's provider refetches its session: the shell goes signed-out.
      void getSession();
    };

    const onMessage = (event: MessageEvent<{ reason: SignedOutReason | null }>) => show(event.data.reason);
    channel?.addEventListener("message", onMessage);

    // The tab you come back to, without clicking anything. Visibility is
    // already covered by next-auth; a focused window that never hid isn't.
    let lastFocusCheck = 0;
    const onFocus = () => {
      if (statusRef.current !== "authenticated" || Date.now() - lastFocusCheck < FOCUS_CHECK_MS) return;
      lastFocusCheck = Date.now();
      void getSession({ broadcast: false }).then(check, () => {});
    };
    window.addEventListener("focus", onFocus);

    check();
    const store = (window as unknown as { cookieStore?: CookieStoreLike }).cookieStore;
    let timer: ReturnType<typeof setInterval> | undefined;
    if (store) store.addEventListener("change", check);
    else timer = setInterval(() => document.visibilityState === "visible" && check(), MARKER_POLL_MS);

    return () => {
      channel?.removeEventListener("message", onMessage);
      channel?.close();
      window.removeEventListener("focus", onFocus);
      store?.removeEventListener("change", check);
      if (timer) clearInterval(timer);
    };
  }, [router]);

  return null;
}
