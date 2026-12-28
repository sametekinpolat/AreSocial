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
import { finishForgetting, forgetRecentSearches, recentSearchesKey } from "@/lib/recent-searches";
import { onSessionSaved, readSavedSession } from "@/lib/secure-tokens";
import { signupProofStore } from "@/lib/signup-proof";
import { trustedDeviceStore } from "@/lib/trusted-device";
import { useThemePreference } from "@/theme/theme-provider";

/**
 * Who is signed in, and what onboarding still needs (#162). The root layout
 * shows the sign-in, onboarding or main screens from `status` and
 * `onboarding`, like the web's route guards.
 */

/** `storage-error`: the phone didn't let the app read the saved session, which is kept (#373). */
export type SessionStatus = "loading" | "signed-out" | "signed-in" | "offline" | "storage-error";

/** Why a saved session couldn't be checked: nothing answered, or the answer was an error (#375). */
export type OfflineReason = "connection" | "server";

/** After signing out of a session that couldn't be read (#373). */
const SESSION_LEFT_OPEN =
  "You're signed out on this phone. The old session may still be listed in Settings → Account → Devices, where you can end it.";
/** The phone refused to store the session, so it lasts until the app closes (#373). */
const SESSION_NOT_SAVED = "Your phone couldn't save your session. You may need to log in again next time you open the app.";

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
  /** What to know about the session: why the server ended it, or a problem with this phone's storage (#373). */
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
  // Whether the last try to read the saved session failed, and whether the last save did (#373).
  const unreadable = useRef(false);
  const unsaved = useRef(false);

  /** Shows the signed-out app. By itself only for a launch without a session, which keeps a guest's recent searches. */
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

  /** A session ended, for whatever reason: nothing the account searched for may stay (#430). */
  const end = useCallback(
    (message: string | null) => {
      void forgetRecentSearches();
      // Open search screens keep what they show when the cache is cleared, so empty their list first.
      queryClient.setQueryData(recentSearchesKey, []);
      reset(message);
    },
    [queryClient, reset]
  );

  /** The one way out: nothing here waits for the network (#372). */
  const leave = useCallback(
    async (message: string | null) => {
      // Noted first: a "Try again" that is still running changes it.
      const lost = unreadable.current;
      // Already here, in case the app is closed before the tokens are gone.
      void forgetRecentSearches();
      let known = false;
      // Memory is empty even if deleting fails; the next launch then finds the token on the list.
      await api.auth
        .signOut((refreshToken) => {
          known = true;
          return pendingSignOuts.add(refreshToken);
        })
        .catch(() => {});
      // Without its token, the server can't be told to end the session (#373).
      end(message ?? (lost && !known ? SESSION_LEFT_OPEN : null));
      void stopPushes();
      void pendingSignOuts.finish();
    },
    [end]
  );

  const reload = useCallback(async () => {
    const started = account.current;
    const read = ++latestRead.current;
    const outdated = () => account.current !== started || latestRead.current !== read;
    let saved;
    try {
      saved = await readSavedSession();
    } catch {
      if (outdated()) return;
      unreadable.current = true;
      if (!loaded.current) setStatus("storage-error");
      return;
    }
    if (outdated()) return;
    unreadable.current = false;
    if (!saved) return loaded.current ? end(null) : reset(null);
    if (!loaded.current) {
      // Closed in the middle of signing out: finish that instead.
      const left = await pendingSignOuts.has(saved.refreshToken);
      if (outdated()) return;
      if (left) return leave(null);
    }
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
      if (isApiError(error, "UNAUTHORIZED")) return end(signedOutMessage());
      if (loaded.current) return;
      setOfflineReason(isApiError(error, "NETWORK") ? "connection" : "server");
      setStatus("offline");
    }
  }, [reset, end, leave, setPreference]);

  const updateAccount = useCallback((changes: AccountChanges) => {
    latestRead.current++;
    if (changes.user) setUser((current) => current && { ...current, ...changes.user });
    if (changes.onboarding) setOnboardingState(changes.onboarding);
    if (changes.deletion === null) setDeletion(null);
  }, []);

  // Restore the saved session once, then follow the client's sign-outs.
  useEffect(() => {
    const reads = latestRead;
    void Promise.resolve().then(reload);
    // The server's message says why, e.g. the password was changed (#303).
    const unsubscribe = onSignedOut((message) => {
      end(message);
      void stopPushes();
    });
    const stopListening = onSessionSaved((saved) => {
      if (unsaved.current === !saved) return;
      unsaved.current = !saved;
      setNotice((current) => (saved ? (current === SESSION_NOT_SAVED ? null : current) : SESSION_NOT_SAVED));
    });
    return () => {
      // A read that is still running has nothing to update any more.
      reads.current++;
      unsubscribe();
      stopListening();
    };
  }, [reload, end]);

  // Finish earlier sign-outs, on the server and on this phone: now, on return to the app, and while it is open.
  useEffect(() => {
    const finish = () => {
      void pendingSignOuts.finish();
      void finishForgetting();
    };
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
      if (loaded.current) end(null);
      account.current++;
      // The server can be reached now, so an earlier sign-out can be finished.
      void pendingSignOuts.finish();
      // A sign-up proof has served once anyone signs in (#306).
      void signupProofStore.clear();
      setNotice(unsaved.current ? SESSION_NOT_SAVED : null);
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
    [reload, end, queryClient]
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
