import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { useQueryClient } from "@tanstack/react-query";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import type { AccountDeletionStatus, MeResponse, MobileSignedIn, Onboarding } from "@aresocial/shared/api";
import { ApiRequestError } from "@aresocial/shared/client";
import { MOBILE_AUTH_LIMITS } from "@aresocial/shared/validations/mobile-auth";
import { api, onSignedOut } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { secureTokens } from "@/lib/secure-tokens";
import { signupProofStore } from "@/lib/signup-proof";
import { trustedDeviceStore } from "@/lib/trusted-device";
import { useThemePreference } from "@/theme/theme-provider";

/**
 * Who is signed in, and what onboarding still needs (#162). The root layout
 * shows the sign-in, onboarding or main screens from `status` and
 * `onboarding`, like the web's route guards.
 */

export type SessionStatus = "loading" | "signed-out" | "signed-in" | "offline";

/**
 * A sign-in that still needs a two-factor code (#350). Kept in memory only:
 * the challenge is a credential, so it never goes into a route or storage.
 */
export type SecondStep = {
  challenge: string;
  methods: TwoFactorMethodName[];
  /** About the code already emailed to accounts that use only email codes. */
  notice: string | null;
  error: string | null;
};

type Session = {
  status: SessionStatus;
  user: MeResponse["user"] | null;
  onboarding: Onboarding | null;
  /** Set while the account waits for deletion (#144): only the cancel screen shows. */
  deletion: AccountDeletionStatus | null;
  /** Why the user was signed out, when the server ended the session. */
  notice: string | null;
  dismissNotice(): void;
  /** `two_factor`: the password was right and `secondStep` is set; ask for the code next (#350). */
  signIn(identifier: string, password: string): Promise<"signed_in" | "two_factor">;
  secondStep: SecondStep | null;
  /** Why the last code step ended without signing in, for the password screen. */
  secondStepEnded: string | null;
  /** The code, or a recovery code. Throws what to show; when the step is over it clears `secondStep` instead. */
  finishSecondStep(code: string, rememberDevice: boolean): Promise<void>;
  /** "Email me a code": what to show. */
  emailSignInCode(): Promise<string | null>;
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
  const [secondStep, setSecondStep] = useState<SecondStep | null>(null);
  const [secondStepEnded, setSecondStepEnded] = useState<string | null>(null);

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
      setSecondStepEnded(null);
      setOnboarding(data.onboarding);
      // reload() signs in once it knows the account's state, so an account
      // waiting for deletion never flashes the main screens (#144).
      await reload();
      // Posts read as a guest lack this account's votes and blocks: refetch them.
      void queryClient.invalidateQueries();
      // Last, so the code screen stays until the app takes over.
      setSecondStep(null);
    },
    [reload, queryClient]
  );

  /** Runs a call of the code step; UNAUTHORIZED means the step is over and the password is needed again. */
  const duringSecondStep = useCallback(async <T,>(call: () => Promise<T>): Promise<T | null> => {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof ApiRequestError) || error.code !== "UNAUTHORIZED") throw error;
      setSecondStepEnded(error.message);
      setSecondStep(null);
      return null;
    }
  }, []);

  const value = useMemo<Session>(
    () => ({
      status,
      user,
      onboarding,
      deletion,
      notice,
      dismissNotice: () => setNotice(null),
      async signIn(identifier, password) {
        setSecondStepEnded(null);
        const trustedDeviceToken = await trustedDeviceStore.get();
        const data = await api.auth.login({ identifier, password, ...device(), ...(trustedDeviceToken ? { trustedDeviceToken } : {}) });
        if (data.status === "signed_in") {
          await adopt(data);
          return "signed_in";
        }
        // Asked for a code anyway: the token no longer works here.
        if (trustedDeviceToken) await trustedDeviceStore.clear();
        const { challenge, methods } = data;
        const step: SecondStep = { challenge, methods, notice: null, error: null };
        if (!methods.includes("totp")) {
          // With only email codes there is one thing to do, so the code is already on its way.
          try {
            step.notice = (await api.auth.emailLoginCode(challenge)).message;
          } catch (error) {
            step.error = errorMessage(error);
          }
        }
        setSecondStep(step);
        return "two_factor";
      },
      secondStep,
      secondStepEnded,
      async finishSecondStep(code, rememberDevice) {
        if (!secondStep) return;
        const data = await duringSecondStep(() => api.auth.loginTwoFactor({ challenge: secondStep.challenge, code, rememberDevice }));
        if (!data) return;
        if (data.trustedDeviceToken) await trustedDeviceStore.set(data.trustedDeviceToken);
        await adopt(data);
      },
      async emailSignInCode() {
        if (!secondStep) return null;
        return (await duringSecondStep(() => api.auth.emailLoginCode(secondStep.challenge)))?.message ?? null;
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
    [status, user, onboarding, deletion, notice, secondStep, secondStepEnded, reload, reset, adopt, duringSecondStep]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
