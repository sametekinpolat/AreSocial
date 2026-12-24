"use client";

import { useContext, useEffect, useRef, useState } from "react";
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
/** How soon to ask again when the server couldn't check the session, plus up to half as much, so tabs spread out. */
const RECHECK_MS = 10_000;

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
 * While the server can't check the session (#388), `useSession` keeps
 * giving the last one it confirmed, or "loading" when there is none yet, and
 * this asks again until there is an answer. The server refuses every request
 * meanwhile, so this only decides what the page looks like.
 */
function LastKnownSession({ children }: { children: React.ReactNode }) {
  const value = useContext(SessionContext!)!;
  const unchecked = isUncheckedSession(value.data);
  const [known, setKnown] = useState<Session | null>(null);
  if (!unchecked && value.status !== "loading" && known !== value.data) setKnown(value.data);

  useEffect(() => {
    if (!unchecked) return;
    const timer = setInterval(() => {
      // As if another tab had asked: a fresh answer for this tab, without waking the others.
      if (document.visibilityState === "visible") void __NEXTAUTH._getSession({ event: "storage" });
    }, RECHECK_MS * (1 + Math.random() / 2));
    return () => clearInterval(timer);
  }, [unchecked]);

  const shown = !unchecked
    ? value
    : known
      ? { ...value, data: known, status: "authenticated" as const }
      : { ...value, data: null, status: "loading" as const };
  return <SessionContext.Provider value={shown}>{children}</SessionContext.Provider>;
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
