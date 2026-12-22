import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { useQueryClient } from "@tanstack/react-query";
import type { AccountDeletionStatus, MeResponse, MobileSignedIn, Onboarding } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { MOBILE_AUTH_LIMITS } from "@aresocial/shared/validations/mobile-auth";
import { api, onSignedOut } from "@/lib/api";
import { secureTokens } from "@/lib/secure-tokens";
import { signupProofStore } from "@/lib/signup-proof";
import { useThemePreference } from "@/theme/theme-provider";

/**
 * Who is signed in, and what onboarding still needs (#162). The root layout
 * shows the sign-in, onboarding or main screens from `status` and
 * `onboarding`, like the web's route guards.
 */

export type SessionStatus = "loading" | "signed-out" | "signed-in" | "offline";

type Session = {
  status: SessionStatus;
  user: MeResponse["user"] | null;
  onboarding: Onboarding | null;
  /** Set while the account waits for deletion (#144): only the cancel screen shows. */
  deletion: AccountDeletionStatus | null;
  /** Why the user was signed out, when the server ended the session. */
  notice: string | null;
  dismissNotice(): void;
  signIn(identifier: string, password: string): Promise<void>;
  /** The device info the server wants with a sign-in, e.g. from the sign-up link (#306). */
  device(): { deviceName: string; platform: "ios" | "android" };
  /** Takes over a sign-in the API client already stored, e.g. from the sign-up link (#306). */
  adoptSignIn(data: MobileSignedIn): Promise<void>;
  signOut(): Promise<void>;
  /** Re-reads the account, for example after an onboarding step. */
  reload(): Promise<void>;
  setOnboarding(onboarding: Onboarding): void;
  /** Forgets the local session without calling the server (it already ended it). `notice` is shown on sign-in. */
  forget(notice?: string): Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used inside <SessionProvider>");
  return session;
}

/** "Maya's iPhone", trimmed to what the server accepts. */
function deviceName() {
  const name = Device.deviceName || Device.modelName || (Platform.OS === "ios" ? "iPhone" : "Android phone");
  return name.slice(0, MOBILE_AUTH_LIMITS.deviceNameMax);
}

const device = () => ({ deviceName: deviceName(), platform: Platform.OS === "ios" ? ("ios" as const) : ("android" as const) });

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { setPreference } = useThemePreference();
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [user, setUser] = useState<MeResponse["user"] | null>(null);
  const [onboarding, setOnboarding] = useState<Onboarding | null>(null);
  const [deletion, setDeletion] = useState<AccountDeletionStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reset = useCallback(
    (message: string | null) => {
      setUser(null);
      setOnboarding(null);
      setDeletion(null);
      setNotice(message);
      setStatus("signed-out");
      queryClient.clear();
    },
    [queryClient]
  );

  const reload = useCallback(async () => {
    if (!(await secureTokens.get())) return reset(null);
    try {
      const me = await api.me.get();
      setUser(me.user);
      setOnboarding(me.onboarding);
      setDeletion(me.deletion ?? null);
      // The theme saved to the account wins, so the web and the app agree (#269).
      if (me.preferences) setPreference(me.preferences.theme);
      setStatus("signed-in");
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === "NETWORK") setStatus("offline");
      else if (error instanceof ApiRequestError && error.code === "UNAUTHORIZED") reset(null);
      else setStatus("offline");
    }
  }, [reset, setPreference]);

  // Restore the saved session once, then follow the client's sign-outs.
  useEffect(() => {
    let alive = true;
    void secureTokens.get().then((saved) => {
      if (!alive) return;
      if (saved) void reload();
      else reset(null);
    });
    // The server's message says why, e.g. the password was changed (#303).
    const unsubscribe = onSignedOut((message) => reset(message));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [reload, reset]);

  const adopt = useCallback(
    async (data: MobileSignedIn) => {
      // A sign-up proof has served once anyone signs in (#306).
      void signupProofStore.clear();
      setNotice(null);
      setOnboarding(data.onboarding);
      // reload() signs in once it knows the account's state, so an account
      // waiting for deletion never flashes the main screens (#144).
      await reload();
      // Posts read as a guest lack this account's votes and blocks: refetch them.
      void queryClient.invalidateQueries();
    },
    [reload, queryClient]
  );

  const value = useMemo<Session>(
    () => ({
      status,
      user,
      onboarding,
      deletion,
      notice,
      dismissNotice: () => setNotice(null),
      async signIn(identifier, password) {
        const data = await api.auth.login({ identifier, password, ...device() });
        // The code step comes with #350; until then, say where to sign in.
        if (data.status !== "signed_in") {
          throw new ApiRequestError(
            "FORBIDDEN",
            "Your account uses two-factor authentication, which this version of the app can't do yet. Sign in on the website for now.",
            403
          );
        }
        await adopt(data);
      },
      device,
      adoptSignIn: adopt,
      async signOut() {
        try {
          await api.auth.logout();
        } catch {
          // Offline: the local session is gone anyway. The server session
          // stays listed under Settings → Devices on the web, where it can be
          // signed out.
        }
        reset(null);
      },
      reload,
      setOnboarding,
      async forget(message) {
        await secureTokens.clear();
        reset(message ?? null);
      },
    }),
    [status, user, onboarding, deletion, notice, reload, reset, adopt]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
