import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as Device from "expo-device";
import { useQueryClient } from "@tanstack/react-query";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import type { AccountDeletionStatus, MeResponse, MobileSignedIn, Onboarding } from "@aresocial/shared/api";
import { ApiRequestError, SessionChangedError } from "@aresocial/shared/client";
import { signedOutMessage } from "@aresocial/shared/sessions";
import { MOBILE_AUTH_LIMITS } from "@aresocial/shared/validations/mobile-auth";
import { api, onSignedOut } from "@/lib/api";
import { errorMessage, isApiError } from "@/lib/errors";
import { pendingSignOuts, SIGN_OUT_RETRY_MS } from "@/lib/pending-sign-outs";
import { stopPushes } from "@/lib/push";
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

/** Why a saved session couldn't be checked: nothing answered, or the answer was an error (#375). */
export type OfflineReason = "connection" | "server";

/** What a successful change did to the account, taken from the API's answer. */
export type AccountChanges = { user?: Partial<MeResponse["user"]>; onboarding?: Onboarding; deletion?: null };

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
  offlineReason: OfflineReason;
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
  /** Signs out on this phone at once; the server session is ended in the background (#372). */
  signOut(): Promise<void>;
  /** Re-reads the account. When that fails, a signed-in user keeps the account and every open screen (#375). */
  reload(): Promise<void>;
  /** Shows a saved change at once, so it doesn't depend on the `reload()` after it (#375). */
  updateAccount(changes: AccountChanges): void;
  setOnboarding(onboarding: Onboarding): void;
  /** Signs out after the server ended the session itself. `notice` is shown on sign-in. */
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
  const [offlineReason, setOfflineReason] = useState<OfflineReason>("connection");
  const [user, setUser] = useState<MeResponse["user"] | null>(null);
  const [onboarding, setOnboardingState] = useState<Onboarding | null>(null);
  const [deletion, setDeletion] = useState<AccountDeletionStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [secondStep, setSecondStep] = useState<SecondStep | null>(null);
  const [secondStepEnded, setSecondStepEnded] = useState<string | null>(null);

  // Goes up when the account on this phone changes, so a slow `/me` of the last one is ignored (#372).
  const account = useRef(0);
  // Whether `user` is this account's: only then can a failed `/me` be ignored (#375).
  const loaded = useRef(false);
  // Goes up with every `/me` and every saved change, so an older answer can't undo a newer one.
  const latestRead = useRef(0);

  const reset = useCallback(
    (message: string | null) => {
      account.current++;
      loaded.current = false;
      setUser(null);
      setOnboardingState(null);
      setDeletion(null);
      setNotice(message);
      setStatus("signed-out");
      queryClient.clear();
    },
    [queryClient]
  );

  const reload = useCallback(async () => {
    const started = account.current;
    const read = ++latestRead.current;
    const outdated = () => account.current !== started || latestRead.current !== read;
    const saved = await secureTokens.get();
    if (outdated()) return;
    if (!saved) return reset(null);
    try {
      const me = await api.me.get();
      if (outdated()) return;
      setUser(me.user);
      setOnboardingState(me.onboarding);
      setDeletion(me.deletion ?? null);
      // The theme saved to the account wins, so the web and the app agree (#269).
      // Only when it first loads: a later answer may be older than a theme just picked here.
      if (me.preferences && !loaded.current) setPreference(me.preferences.theme);
      loaded.current = true;
      setStatus("signed-in");
    } catch (error) {
      // Whoever changed the session also updates what is shown.
      if (outdated() || error instanceof SessionChangedError) return;
      // The client reports a refused refresh itself, with the reason. Here the refresh worked and `/me` was refused.
      if (isApiError(error, "UNAUTHORIZED")) return reset(signedOutMessage());
      if (loaded.current) return;
      setOfflineReason(isApiError(error, "NETWORK") ? "connection" : "server");
      setStatus("offline");
    }
  }, [reset, setPreference]);

  const updateAccount = useCallback((changes: AccountChanges) => {
    latestRead.current++;
    if (changes.user) setUser((current) => current && { ...current, ...changes.user });
    if (changes.onboarding) setOnboardingState(changes.onboarding);
    if (changes.deletion === null) setDeletion(null);
  }, []);

  /** The one way out: nothing here waits for the network (#372). */
  const leave = useCallback(
    async (message: string | null) => {
      // Memory is empty even if deleting fails; the next launch then finds the token on the list.
      await api.auth.signOut(pendingSignOuts.add).catch(() => {});
      reset(message);
      void stopPushes();
      void pendingSignOuts.finish();
    },
    [reset]
  );

  // Restore the saved session once, then follow the client's sign-outs.
  useEffect(() => {
    let alive = true;
    void secureTokens.get().then(async (saved) => {
      // Closed in the middle of signing out: finish that instead.
      const left = !!saved && (await pendingSignOuts.has(saved.refreshToken));
      if (!alive) return;
      if (left) void leave(null);
      else if (saved) void reload();
      else reset(null);
    });
    // The server's message says why, e.g. the password was changed (#303).
    const unsubscribe = onSignedOut((message) => {
      reset(message);
      void stopPushes();
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [reload, reset, leave]);

  // End sessions the server couldn't be told about yet: now, on return to the app, and while it is open.
  useEffect(() => {
    const finish = () => void pendingSignOuts.finish();
    finish();
    const timer = setInterval(finish, SIGN_OUT_RETRY_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") finish();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  const adopt = useCallback(
    async (data: MobileSignedIn) => {
      // A sign-up link can sign in over another account: nothing of that one may stay (#375).
      if (loaded.current) reset(null);
      account.current++;
      // The server can be reached now, so an earlier sign-out can be finished.
      void pendingSignOuts.finish();
      // A sign-up proof has served once anyone signs in (#306).
      void signupProofStore.clear();
      setNotice(null);
      setSecondStepEnded(null);
      setOnboardingState(data.onboarding);
      // reload() signs in once it knows the account's state, so an account
      // waiting for deletion never flashes the main screens (#144).
      await reload();
      // Posts read as a guest lack this account's votes and blocks: refetch them.
      void queryClient.invalidateQueries();
      // Last, so the code screen stays until the app takes over.
      setSecondStep(null);
    },
    [reload, reset, queryClient]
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
      offlineReason,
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
      signOut: () => leave(null),
      reload,
      updateAccount,
      setOnboarding: (next) => updateAccount({ onboarding: next }),
      forget: (message) => leave(message ?? null),
    }),
    [status, offlineReason, user, onboarding, deletion, notice, secondStep, secondStepEnded, reload, updateAccount, leave, adopt, duringSecondStep]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
