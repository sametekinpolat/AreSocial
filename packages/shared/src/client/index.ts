import { NETWORK_MESSAGE } from "../request-errors";
import type {
  EmailAddresses,
  ApiError,
  ApiErrorCode,
  CommunitiesResponse,
  CommunitySearchResponse,
  CommunityResponse,
  CreateCommunityResponse,
  CreateEventResponse,
  JoinedCommunity,
  MembershipResponse,
  RsvpResponse,
  MeResponse,
  MessageResponse,
  TotpSetupResponse,
  TrustedDevicesResponse,
  TwoFactorChangedResponse,
  TwoFactorStatus,
  PushSettingsResponse,
  PasswordResetLinkResponse,
  ConfirmEmailResponse,
  EmailLinkResponse,
  StaffConfirmedResponse,
  MySettingsResponse,
  ProfileImagesResponse,
  DataExportResponse,
  DataExportDownloadResponse,
  StaffVerificationResponse,
  StaffVerificationRequestResponse,
  MobileLoginResponse,
  MobileSignedIn,
  MobileRefreshResponse,
  MobileTokens,
  OnboardingResponse,
  Page,
  ProfileComment,
  SaveResponse,
  SavedCommentItem,
  UpdateProfileResponse,
  UserProfileResponse,
  VoteResponse,
  UsernameAvailability,
  VerificationSentResponse,
  VerificationStatusResponse,
  SignUpLinkResponse,
  VerifyEmailResponse,
  LinkPreviewState,
  UploadStatus,
  UploadTicket,
  BlockResponse,
  BlockedUserItem,
  ReportOptionsResponse,
  ReportResponse,
  ReportTargetRef,
  DeletionPlanResponse,
  DeletionScheduledResponse,
  InviteResponse,
  NotificationsResponse,
  UnreadCountResponse,
  CommunitySettingsResponse,
  CommunityFlairsResponse,
  ModeratorPermissionSet,
  SearchResponse,
  SearchSuggestionsResponse,
  ModerationCommentsResponse,
  ModerationPanelResponse,
  ModerationPostsResponse,
  ModerationReportsResponse,
  PlatformReportsResponse,
  ReportedMessageContext,
  ModerationRemovedComment,
  ModerationRemovedPost,
  ModerationReportStatus,
  HiddenPhotosResponse,
  PasswordChangedResponse,
  ConversationResponse,
  InboxResponse,
  MessageEligibility,
  MessagingSettingsResponse,
  ProfilePrivacyResponse,
  SendMessageResponse,
  UnreadCounts,
} from "../api";
import type { WhoCanMessage } from "../validations/messages";
import type { ProfilePrivacyInput } from "../validations/profile-privacy";
import type { DeletionRequestInput } from "../validations/account-deletion";
import type { ReportInput } from "../validations/report";
import { signedOutMessage } from "../sessions";
import type { PostPayload } from "../composer/draft";
import type { PlatformDecisionInput } from "../validations/api";
import type { MediaPurpose } from "../validations/media";
import type { CommentData, CommentReplies, CommentSort, CommentsPage, CommentThread } from "../comments";
import type { FeedPostData } from "../posts";
import type { DraftChanged } from "../client-key";
import type { DeviceSessionsResponse, SessionKind } from "../sessions";
import type { AppConfig } from "../university";
import type { TwoFactorMethodName } from "../validations/two-factor";
import { TRUSTED_DEVICE_HEADER } from "../two-factor";
import type { RichTextDoc } from "../rich-text/schema";
import type { SearchSort, SearchType } from "../validations/search";
import type { PushNotificationType } from "../validations/settings";
import type { CommunityDirectorySort, CommunityPostSort, HomeFeedSort, ModerationPostFilter, NotificationsQuery, ReportUserActionKey } from "../validations/api";

/**
 * Typed client for `/api/v1` (#162), used by the mobile app. Every method
 * matches a row of `docs/api/README.md` and returns the shared types.
 *
 * Tokens: the client reads and writes them through `TokenStore` (the app
 * backs it with secure storage). It refreshes shortly before the access
 * token expires, and once more on a 401. Only one refresh runs at a time,
 * because the server treats two refreshes with the same token as theft. If
 * the server refuses the refresh (401), the tokens are cleared and
 * `onSignedOut` runs. Nothing else signs anyone out: network failures,
 * timeouts and other errors leave the tokens alone (#208).
 *
 * Every sign-in and sign-out starts a new session number (#372). Whatever
 * was still running under an older one can't store or clear tokens, is never
 * sent again with another account's token, and fails with
 * `SessionChangedError` instead of delivering its answer.
 *
 * Every request gives up after `timeoutMs`, so a dead connection can't hold
 * the refresh, and every request waiting on it, for minutes.
 */

export type StoredTokens = MobileTokens;

/**
 * The part of `fetch` the client needs. Declared here because this package
 * leaves out DOM types on purpose; the global `fetch` of browsers, Node and
 * React Native fits it.
 */
export type FetchResponse = { status: number; ok: boolean; json(): Promise<unknown> };
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }
) => Promise<FetchResponse>;

export interface TokenStore {
  get(): Promise<StoredTokens | null>;
  set(tokens: StoredTokens): Promise<void>;
  clear(): Promise<void>;
}

/**
 * Keeps the tokens in memory after the first read (#208), so requests don't
 * call the Keychain/Keystore each time; `store` stays the persisted copy.
 * Writes run one after the other, and a write that `clear()` overtook
 * doesn't come back into memory (#372). Use the returned store everywhere the
 * app touches tokens.
 *
 * Tokens the store refuses are still kept in memory (#373): the server has
 * already replaced the old ones, and using those again would end the session.
 * `set` doesn't fail then; `onSaved` hears whether the last write was kept.
 */
export function cachedTokenStore(store: TokenStore, onSaved?: (saved: boolean) => void): TokenStore {
  let cached: StoredTokens | null | undefined;
  let loading: Promise<StoredTokens | null> | null = null;
  // Bumped on every write, so a slow first read can't overwrite newer tokens.
  let version = 0;
  let lastWrite: Promise<void> = Promise.resolve();
  const inOrder = (write: () => Promise<void>) => {
    const run = lastWrite.then(write);
    lastWrite = run.catch(() => {});
    return run;
  };
  return {
    async get() {
      if (cached !== undefined) return cached;
      if (!loading) {
        const started = version;
        loading = store.get().then(
          (tokens) => {
            if (version === started) cached = tokens;
            loading = null;
            return cached !== undefined ? cached : tokens;
          },
          (error: unknown) => {
            loading = null;
            throw error;
          }
        );
      }
      return loading;
    },
    async set(tokens) {
      const mine = ++version;
      const saved = await inOrder(() => store.set(tokens)).then(
        () => true,
        () => false
      );
      if (version !== mine) return;
      cached = tokens;
      onSaved?.(saved);
    },
    async clear() {
      version++;
      cached = null;
      await inOrder(() => store.clear());
    },
  };
}

/** A failed request: `code` is stable (branch on it), `message` can be shown as is. */
export class ApiRequestError extends Error {
  constructor(
    readonly code: ApiErrorCode | "NETWORK",
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

/**
 * A request that was still running when its account signed out or another one
 * signed in (#372). Its message is empty on purpose: whoever holds the phone
 * now shouldn't see anything about it.
 */
export class SessionChangedError extends ApiRequestError {
  constructor() {
    super("UNAUTHORIZED", "", 401);
    this.name = "SessionChangedError";
  }
}

export type ApiClientOptions = {
  /** Origin of the web app, such as `http://192.168.1.20:3000`. */
  baseUrl: string;
  tokens: TokenStore;
  /**
   * Runs when the session ends on the server (refresh refused), with the
   * server's message saying why (#303).
   */
  onSignedOut?: (message: string) => void;
  fetch?: FetchLike;
  /** Sent with every request, such as the app's build (#432). */
  headers?: Record<string, string>;
  /** Runs when the server refuses this build as too old (#432). The tokens stay. */
  onUpdateRequired?: () => void;
  /** Refresh this long before the access token expires. Default 60 s. */
  refreshEarlyMs?: number;
  /** Give up on a request after this long. Default 15 s. */
  timeoutMs?: number;
  now?: () => number;
};

/** The password and a code, for changes that weaken two-factor authentication (`TwoFactorProofSchema`). */
export type TwoFactorProofInput = { password: string; code: string };

/** A new address with the password, and a code when 2FA is on (#394). */
export type AddressChangeInput = { email: string; password: string; code?: string };

type Auth = "none" | "optional" | "required";
type RequestOptions = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; query?: Record<string, string | undefined>; headers?: Record<string, string>; auth?: Auth };

/** Base of a community's moderation routes (#270). */
const modPath = (name: string) => `/communities/${encodeURIComponent(name)}/moderation`;

const TIMEOUT_MESSAGE = "AreSocial is taking too long to answer. Check your connection and try again.";


export function createApiClient(options: ApiClientOptions) {
  const doFetch = options.fetch ?? (globalThis as unknown as { fetch: FetchLike }).fetch;
  const now = options.now ?? Date.now;
  const early = options.refreshEarlyMs ?? 60_000;
  const timeoutMs = options.timeoutMs ?? 15_000;
  // A loop, not /\/+$/: that regex is quadratic on long runs of slashes (CodeQL js/polynomial-redos).
  let base = options.baseUrl;
  while (base.endsWith("/")) base = base.slice(0, -1);
  let refreshing: Promise<StoredTokens | null> | null = null;
  // The session number (#372), and the last one the server itself ended.
  let session = 0;
  let endedByServer = -1;

  /** Every sign-in and sign-out goes through here, in the same moment as its write. */
  function nextSession() {
    session++;
    // The next account must not wait for this one's refresh.
    refreshing = null;
  }

  /** Forgets the session on this device. Memory is empty at once; the promise is the stored copy. */
  function dropSession() {
    nextSession();
    return options.tokens.clear();
  }

  /**
   * Whether someone signed out or in since `started`. A session the server
   * just ended doesn't count: its requests still say why they failed.
   */
  const replaced = (started: number) => session !== started && !(endedByServer === started && session === started + 1);

  async function send(path: string, { method = "GET", body, query, headers: extra }: RequestOptions, accessToken?: string) {
    const search = Object.entries(query ?? {})
      .filter((entry): entry is [string, string] => entry[1] !== undefined)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join("&");
    const url = `${base}/api/v1${path}${search ? `?${search}` : ""}`;
    const headers: Record<string, string> = { accept: "application/json", ...options.headers, ...extra };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (accessToken) headers.authorization = `Bearer ${accessToken}`;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new ApiRequestError("NETWORK", TIMEOUT_MESSAGE, 0));
      }, timeoutMs);
    });
    const fetching = doFetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      ...(controller ? { signal: controller.signal } : {}),
    }).catch(() => {
      throw new ApiRequestError("NETWORK", NETWORK_MESSAGE, 0);
    });
    try {
      // The race also covers a fetch that ignores the signal.
      return await Promise.race([fetching, timedOut]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function read<T>(response: FetchResponse): Promise<T> {
    if (response.status === 204) return undefined as T;
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiRequestError("INTERNAL", "Something went wrong on our side. Please try again.", response.status);
    }
    if (!response.ok) {
      const error = (payload as Partial<ApiError>)?.error;
      if (error?.code === "UPDATE_REQUIRED") options.onUpdateRequired?.();
      throw new ApiRequestError(error?.code ?? "INTERNAL", error?.message ?? "Something went wrong.", response.status);
    }
    return payload as T;
  }

  async function signedOutByServer(message: string) {
    endedByServer = session;
    // Memory is empty even if deleting fails, so the app must hear about it either way (#375).
    const cleared = dropSession().catch(() => {});
    const mine = session;
    await cleared;
    if (session === mine) options.onSignedOut?.(message);
  }

  /** One refresh at a time; everyone waiting shares its result. */
  function refresh(): Promise<StoredTokens | null> {
    if (refreshing) return refreshing;
    const started = session;
    const run = (async () => {
      const current = await options.tokens.get();
      if (!current || session !== started) return null;
      const response = await send("/auth/refresh", { method: "POST", body: { refreshToken: current.refreshToken } });
      // Only a 401 means the session is over. Anything else (a 400, 429 or
      // 5xx) throws below and keeps the tokens for the next try (#208).
      if (response.status === 401) {
        const payload = await response.json().catch(() => null);
        const message = (payload as Partial<ApiError> | null)?.error?.message;
        if (session === started) await signedOutByServer(message ?? signedOutMessage());
        return null;
      }
      const data = await read<MobileRefreshResponse>(response);
      if (session !== started) return null;
      const tokens = {
        accessToken: data.accessToken,
        accessTokenExpiresAt: data.accessTokenExpiresAt,
        refreshToken: data.refreshToken,
      };
      await options.tokens.set(tokens);
      return session === started ? tokens : null;
    })().finally(() => {
      if (refreshing === run) refreshing = null;
    });
    refreshing = run;
    return run;
  }

  /** A usable access token, refreshing first if it is about to expire. */
  async function accessToken(): Promise<string | null> {
    if (refreshing) return (await refreshing)?.accessToken ?? null;
    const tokens = await options.tokens.get();
    if (!tokens) return null;
    if (Date.parse(tokens.accessTokenExpiresAt) - early <= now()) return (await refresh())?.accessToken ?? null;
    return tokens.accessToken;
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const auth = opts.auth ?? "optional";
    if (auth === "none") return read<T>(await send(path, opts));

    const started = session;
    const sameSession = () => {
      if (replaced(started)) throw new SessionChangedError();
    };
    try {
      const token = await accessToken();
      sameSession();
      if (!token && auth === "required") throw new ApiRequestError("UNAUTHORIZED", "Sign in to continue.", 401);
      let response = await send(path, opts, token ?? undefined);
      if (response.status === 401 && token) {
        // Expired early or revoked: refresh once and retry once.
        sameSession();
        const fresh = await refresh();
        sameSession();
        if (!fresh) throw new ApiRequestError("UNAUTHORIZED", signedOutMessage(), 401);
        response = await send(path, opts, fresh.accessToken);
      }
      const data = await read<T>(response);
      // What a guest read stays good after signing in.
      if (token) sameSession();
      return data;
    } catch (error) {
      sameSession();
      throw error;
    }
  }

  const post = <T>(path: string, body: unknown, auth: Auth) => request<T>(path, { method: "POST", body, auth });

  /**
   * Runs a change that ended the other sessions, and stores this phone's new
   * access token, unless the session changed meanwhile.
   */
  async function keepSignedIn<T extends { accessToken?: string; accessTokenExpiresAt?: string }>(change: () => Promise<T>): Promise<T> {
    const started = session;
    const data = await change();
    const current = await options.tokens.get();
    if (session === started && current && data.accessToken && data.accessTokenExpiresAt) {
      await options.tokens.set({ ...current, accessToken: data.accessToken, accessTokenExpiresAt: data.accessTokenExpiresAt });
    }
    return data;
  }

  /** A two-factor change (#350): keeps this phone signed in, and hands on the message and any new recovery codes. */
  async function twoFactorChange(path: string, method: "POST" | "DELETE", body: unknown) {
    const data = await keepSignedIn(() =>
      request<TwoFactorChangedResponse>(`/me/two-factor${path}`, { method, body, auth: "required" })
    );
    return { message: data.message, recoveryCodes: data.recoveryCodes };
  }

  function storeSignIn(data: MobileSignedIn) {
    // First, so the last account can't come back at the next launch if this save fails (#373).
    void dropSession().catch(() => {});
    return options.tokens.set({
      accessToken: data.accessToken,
      accessTokenExpiresAt: data.accessTokenExpiresAt,
      refreshToken: data.refreshToken,
    });
  }

  return {
    auth: {
      /**
       * Signs in and stores the tokens. With two-factor authentication on
       * (#348) the answer is `two_factor_required` and nothing is stored:
       * call `loginTwoFactor` with its challenge and a code.
       */
      async login(input: {
        identifier: string;
        password: string;
        deviceName: string;
        platform: "ios" | "android";
        /** This phone's remembered-device token, if it has one. */
        trustedDeviceToken?: string;
      }) {
        const data = await post<MobileLoginResponse>("/auth/login", input, "none");
        if (data.status === "signed_in") await storeSignIn(data);
        return data;
      },
      /** The code step (#348): stores the tokens. Keep `trustedDeviceToken` when the answer has one. */
      async loginTwoFactor(input: { challenge: string; code: string; rememberDevice: boolean }) {
        const data = await post<MobileSignedIn>("/auth/login/two-factor", input, "none");
        await storeSignIn(data);
        return data;
      },
      /** "Email me a code" on the code step (#348). */
      emailLoginCode: (challenge: string) =>
        post<{ message: string }>("/auth/login/two-factor/email", { challenge }, "none"),
      register: (input: {
        email: string;
        username: string;
        password: string;
        confirmPassword: string;
        /** Both required (#308): the server refuses the sign-up without them. */
        acceptTerms: boolean;
        acknowledgePrivacy: boolean;
        platformUpdateEmails: boolean;
      }) =>
        post<VerificationSentResponse>("/auth/register", input, "none"),
      /** Whether the sign-up that `proof` belongs to has verified its email (#306). */
      verificationStatus: (proof: string) =>
        post<VerificationStatusResponse>("/auth/verification-status", { proof }, "none"),
      resendVerification: (email: string) => post<MessageResponse>("/auth/resend-verification", { email }, "none"),
      forgotPassword: (email: string) => post<MessageResponse>("/auth/forgot-password", { email }, "none"),
      /** Email links opened in the app (#272). Each token is used once and never stored. */
      emailLinks: {
        /**
         * With `proof` (the sign-up proof the register call returned, #306)
         * and the device, the link also signs in when this device registered:
         * the tokens are stored and `status` is `signed_in`. With `password`
         * (#397) it only verifies; log in next.
         */
        async verifyEmail(
          token: string,
          using: { proof: string; deviceName: string; platform: "ios" | "android" } | { password: string }
        ) {
          const data = await post<VerifyEmailResponse>("/auth/verify-email", { token, ...using }, "none");
          if (data.status === "signed_in") await storeSignIn(data);
          return data;
        },
        /** What a sign-up link is for (#397). Spends nothing. */
        checkSignUp: (token: string, proof?: string) => post<SignUpLinkResponse>("/auth/verify-email/check", { token, proof }, "none"),
        /** "I didn't sign up": deletes the unverified sign-up. */
        refuseSignUp: (token: string) => post<MessageResponse>("/auth/verify-email/refuse", { token }, "none"),
        checkReset: (token: string) => request<PasswordResetLinkResponse>("/auth/reset-password", { query: { token }, auth: "none" }),
        resetPassword: (input: { token: string; password: string; confirm: string }) =>
          post<MessageResponse>("/auth/reset-password", input, "none"),
        /** What an email-change or staff link is for (#393). Spends nothing. Confirming needs the account that asked; refusing doesn't. */
        checkEmail: (token: string) => request<EmailLinkResponse>("/auth/confirm-email", { query: { token } }),
        confirmEmail: (token: string) => post<ConfirmEmailResponse>("/auth/confirm-email", { token }, "required"),
        refuseEmail: (token: string) => post<MessageResponse>("/auth/confirm-email/refuse", { token }, "none"),
        checkStaff: (token: string) => request<EmailLinkResponse>("/auth/verify-staff", { query: { token } }),
        verifyStaff: (token: string) => post<StaffConfirmedResponse>("/auth/verify-staff", { token }, "required"),
        refuseStaff: (token: string) => post<MessageResponse>("/auth/verify-staff/refuse", { token }, "none"),
      },
      usernameAvailable: (username: string) =>
        request<UsernameAvailability>("/auth/username-available", { query: { username }, auth: "none" }),
      /**
       * Signs out on this device only, without the network (#372).
       * `remember` gets the refresh token first, so the server session can be
       * ended with `endSession` later, even after a restart.
       */
      async signOut(remember?: (refreshToken: string) => Promise<void>) {
        // A failed read or save must not keep anyone signed in.
        const tokens = await options.tokens.get().catch(() => null);
        if (tokens) await remember?.(tokens.refreshToken).catch(() => {});
        await dropSession();
      },
      /**
       * Ends the server session behind a refresh token, without touching this
       * device's tokens. True only for the API's own 204: a Wi-Fi login page
       * can answer in its place.
       */
      async endSession(refreshToken: string): Promise<boolean> {
        return (await send("/auth/logout", { method: "POST", body: { refreshToken } })).status === 204;
      },
      /** Ends every session of the account, web included. */
      async logoutEverywhere() {
        const started = session;
        try {
          await request<void>("/auth/logout-all", { method: "POST", auth: "required" });
        } finally {
          if (session === started) await dropSession();
        }
      },
    },
    me: {
      get: () => request<MeResponse>("/me", { auth: "required" }),
      /** Communities you've joined, most recently joined first: the sidebar's "My communities". */
      communities: () => request<JoinedCommunity[]>("/me/communities", { auth: "required" }),
      setPassword: (input: { password: string; confirm: string }) => post<OnboardingResponse>("/me/password", input, "required"),
      chooseUsername: (username: string) =>
        post<OnboardingResponse & { username: string }>("/me/username", { username }, "required"),
      /** Sets email and username. The server ends the session: clear tokens and ask to verify. */
      async completeOnboarding(input: { email: string; username: string }) {
        const data = await post<VerificationSentResponse>("/me/onboarding", input, "required");
        await dropSession();
        return data;
      },
      /** Sets your display name; an empty one clears it (#163). */
      updateProfile: (input: { name: string }) =>
        request<UpdateProfileResponse>("/me/profile", { method: "PATCH", body: input, auth: "required" }),
      /** Settings (#269): the web's Settings → Profile, Account, Preferences and Privacy. */
      settings: {
        get: () => request<MySettingsResponse>("/me/settings", { auth: "required" }),
        /** Sets the avatar and/or banner from finished uploads (purpose AVATAR / BANNER). */
        setImages: (input: { avatarId?: string; bannerId?: string }) =>
          request<ProfileImagesResponse>("/me/images", { method: "PUT", body: input, auth: "required" }),
        /**
         * Changes the password (#269). Every other session ends; this one
         * stays signed in with the new access token stored here.
         */
        async changePassword(input: { currentPassword: string; password: string; confirm: string }) {
          const data = await keepSignedIn(() =>
            request<PasswordChangedResponse>("/me/password", { method: "PUT", body: input, auth: "required" })
          );
          return { message: data.message };
        },
        /** Adds a password to an account that signs in only with a linked provider; no session ends. */
        addPassword: (input: { password: string; confirm: string }) =>
          post<MessageResponse>("/me/password/add", input, "required"),
        setTheme: (theme: "light" | "dark" | "system") =>
          request<MessageResponse>("/me/preferences", { method: "PUT", body: { theme }, auth: "required" }),
        dataExport: {
          get: () => request<DataExportResponse>("/me/data-export", { auth: "required" }),
          request: () => post<MessageResponse>("/me/data-export", {}, "required"),
          /** A short-lived link to the ZIP: open it at once. */
          download: () => request<DataExportDownloadResponse>("/me/data-export/download", { auth: "required" }),
        },
        staff: {
          get: () => request<StaffVerificationResponse>("/me/staff-verification", { auth: "required" }),
          verify: (input: { badgeId: string; email: string }) =>
            post<StaffVerificationRequestResponse>("/me/staff-verification", input, "required"),
          cancel: () => request<MessageResponse>("/me/staff-verification", { method: "DELETE", auth: "required" }),
          changeTitle: (badgeId: string) =>
            request<MessageResponse>("/me/staff-verification/title", { method: "PUT", body: { badgeId }, auth: "required" }),
        },
      },
      /** Your Saved list (#108), newest saved first. Only you can read it. */
      saved: {
        posts: (cursor?: string) => request<Page<FeedPostData>>("/me/saved/posts", { query: { cursor }, auth: "required" }),
        comments: (cursor?: string) =>
          request<Page<SavedCommentItem>>("/me/saved/comments", { query: { cursor }, auth: "required" }),
      },
      /** Deleting your account (#144). */
      deletion: {
        /** What deleting would do: owned communities and who gets them, the global moderator role. */
        plan: () => request<DeletionPlanResponse>("/me/deletion", { auth: "required" }),
        /** Schedules the deletion. The server ends every session: clear the tokens afterwards. */
        async request(input: DeletionRequestInput) {
          const data = await post<DeletionScheduledResponse>("/me/deletion", input, "required");
          await dropSession();
          return data;
        },
        /** Cancels a pending deletion. */
        cancel: () => request<MessageResponse>("/me/deletion", { method: "DELETE", auth: "required" }),
      },
      /** Your notifications (#163), the web's list. */
      /** Unread conversations and notifications (#59), while the live stream can't connect. */
      unread: () => request<UnreadCounts>("/me/unread", { auth: "required" }),
      /** Settings → Privacy → Who can message me (#341). */
      messaging: {
        get: () => request<MessagingSettingsResponse>("/me/messaging", { auth: "required" }),
        set: (whoCanMessage: WhoCanMessage) =>
          request<MessagingSettingsResponse>("/me/messaging", { method: "PUT", body: { whoCanMessage }, auth: "required" }),
      },
      /** Settings → Privacy → Profile visibility (#317). Send only the switches that change. */
      profilePrivacy: {
        get: () => request<ProfilePrivacyResponse>("/me/profile-privacy", { auth: "required" }),
        set: (input: ProfilePrivacyInput) =>
          request<ProfilePrivacyResponse>("/me/profile-privacy", { method: "PUT", body: input, auth: "required" }),
      },
      notifications: {
        /** Newest first. `cursor` loads the next batch; `since` loads again what's shown (#475). */
        list: (query: NotificationsQuery = {}) => request<NotificationsResponse>("/me/notifications", { query, auth: "required" }),
        unread: () => request<UnreadCountResponse>("/me/notifications/unread", { auth: "required" }),
        /** Marks one read. Safe to retry. */
        read: (id: string) =>
          request<void>(`/me/notifications/${encodeURIComponent(id)}/read`, { method: "POST", auth: "required" }),
        /** Marks all read; with `upTo` (the newest `createdAt` shown), newer ones stay unread (#380). */
        readAll: (upTo?: string) =>
          request<void>("/me/notifications/read-all", { method: "POST", query: { upTo }, auth: "required" }),
      },
      /** People you blocked (#89), newest first. */
      blocks: {
        list: () => request<BlockedUserItem[]>("/me/blocks", { auth: "required" }),
        /** Blocks (`true`) or unblocks (`false`) a user. Safe to retry. */
        set: (userId: string, blocked: boolean) =>
          request<BlockResponse>(`/me/blocks/${encodeURIComponent(userId)}`, { method: "PUT", body: { blocked }, auth: "required" }),
      },
      /** Settings → Devices (#266): every browser and phone signed in, this one marked `current`. */
      sessions: {
        list: () => request<DeviceSessionsResponse>("/me/sessions", { auth: "required" }),
        /** Signs one browser or phone out at once. */
        end: (kind: SessionKind, id: string) =>
          request<void>(`/me/sessions/${kind}/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
        /** Signs out everything except this phone. */
        endOthers: () => request<void>("/me/sessions/sign-out-all", { method: "POST", auth: "required" }),
      },
      /** Settings → Account → Two-factor authentication (#350). */
      twoFactor: {
        get: () => request<TwoFactorStatus>("/me/two-factor", { auth: "required" }),
        /** Starts adding the authenticator app: the key and the `otpauth://` link. */
        startTotp: (password: string) => post<TotpSetupResponse>("/me/two-factor/methods/totp", { password }, "required"),
        /** Starts adding email codes: sends the first one. */
        startEmail: (password: string) => post<MessageResponse>("/me/two-factor/methods/email", { password }, "required"),
        /** The new method's first code. The first method turns 2FA on and answers with the recovery codes. */
        confirm: (method: TwoFactorMethodName, code: string) => twoFactorChange(`/methods/${method}/confirm`, "POST", { code }),
        /** Emails a code: for confirming a change, or again while setting up email codes. */
        emailCode: () => post<MessageResponse>("/me/two-factor/email-code", {}, "required"),
        remove: (method: TwoFactorMethodName, proof: TwoFactorProofInput) => twoFactorChange(`/methods/${method}`, "DELETE", proof),
        renewCodes: (proof: TwoFactorProofInput) => twoFactorChange("/recovery-codes", "POST", proof),
        turnOff: (proof: TwoFactorProofInput) => twoFactorChange("", "DELETE", proof),
        /** Stops a moderator's reset that is still waiting. */
        cancelReset: () => request<MessageResponse>("/me/two-factor/reset", { method: "DELETE", auth: "required" }),
      },
      /** Remembered devices (#350): they sign in without a two-factor code. */
      trustedDevices: {
        /** `current` is this phone's own token, to mark it in the list. */
        list: (current?: string | null) =>
          request<TrustedDevicesResponse>("/me/trusted-devices", {
            auth: "required",
            headers: current ? { [TRUSTED_DEVICE_HEADER]: current } : undefined,
          }),
        forget: (id: string) => request<void>(`/me/trusted-devices/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
        forgetAll: () => request<MessageResponse>("/me/trusted-devices", { method: "DELETE", auth: "required" }),
      },
      /** Push notifications on this phone (#273). Ending the session removes its token. */
      push: {
        get: () => request<PushSettingsResponse>("/me/push-token", { auth: "required" }),
        /** Registers or replaces this phone's token; safe to repeat on every launch. Without `mutedTypes` the saved ones stay. */
        register: (token: string, mutedTypes?: PushNotificationType[]) =>
          post<PushSettingsResponse>("/me/push-token", { token, mutedTypes }, "required"),
        unregister: () => request<void>("/me/push-token", { method: "DELETE", auth: "required" }),
      },
      /** Contact and university addresses (#274). */
      email: {
        get: () => request<EmailAddresses>("/me/email", { auth: "required" }),
        /** Emails a link to a personal address; it becomes the contact address once opened. */
        addContact: (input: AddressChangeInput) => post<MessageResponse>("/me/email", input, "required"),
        cancelContact: () => request<MessageResponse>("/me/email", { method: "DELETE", auth: "required" }),
        /** Makes the university address the contact address again. */
        useUniversity: () => post<EmailAddresses>("/me/email/use-university", {}, "required"),
      },
      universityEmail: {
        /** Emails a link to another university address, e.g. student to staff. */
        change: (input: AddressChangeInput) => post<MessageResponse>("/me/university-email", input, "required"),
        cancel: () => request<void>("/me/university-email", { method: "DELETE", auth: "required" }),
      },
    },
    /** Public settings (#274): university email domains for the sign-up check. */
    config: () => request<AppConfig>("/config"),
    /** The home feed's Latest, Top or Events (#420). */
    feed: (sort: HomeFeedSort = "new", cursor?: string) => request<Page<FeedPostData>>("/feed", { query: { sort, cursor } }),
    posts: {
      get: (id: string) => request<FeedPostData>(`/posts/${encodeURIComponent(id)}`),
      /** Creates a post (#180); build the body with `draftPayload`. */
      create: (input: PostPayload & { communityId: string; flairId?: string | null; clientKey?: string }) =>
        post<FeedPostData & DraftChanged>("/posts", input, "required"),
      /**
       * Edits your own post; build the body with `editPayload` (media only when it changed).
       * Send `flairId` only to change the flair (#320): left out, it stays.
       */
      edit: (id: string, input: PostPayload & { flairId?: string | null }) =>
        request<FeedPostData>(`/posts/${encodeURIComponent(id)}`, { method: "PATCH", body: input, auth: "required" }),
      delete: (id: string) => request<void>(`/posts/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
      /** Sets your vote (#176): 1, -1 or 0 for none. Safe to retry. */
      vote: (id: string, value: 1 | -1 | 0) =>
        request<VoteResponse>(`/posts/${encodeURIComponent(id)}/vote`, { method: "PUT", body: { value }, auth: "required" }),
      /** Sets whether the post is saved (#108). Safe to retry. */
      save: (id: string, saved: boolean) =>
        request<SaveResponse>(`/posts/${encodeURIComponent(id)}/save`, { method: "PUT", body: { saved }, auth: "required" }),
      /**
       * A page of a post's top-level comments in `sort` order, with the first
       * replies of each thread (#205). Pass `nextCursor` back for the next page.
       */
      comments: (id: string, sort: CommentSort, cursor?: string) =>
        request<CommentsPage>(`/posts/${encodeURIComponent(id)}/comments`, { query: { sort, cursor } }),
      /** Adds a comment, or a reply with `parentCommentId`. */
      /** Adds a comment or reply (#156): the comment editor's document. */
      comment: (id: string, input: { content: RichTextDoc; parentCommentId?: string; clientKey?: string }) =>
        post<CommentData & DraftChanged>(`/posts/${encodeURIComponent(id)}/comments`, input, "required"),
    },
    comments: {
      /** More replies to a comment, oldest first, after the reply `after` (#205). */
      replies: (id: string, after?: string) =>
        request<CommentReplies>(`/comments/${encodeURIComponent(id)}/replies`, { query: { after } }),
      /** The conversation around a comment, for a link to it (#419). */
      thread: (id: string) => request<CommentThread>(`/comments/${encodeURIComponent(id)}/thread`),
      edit: (id: string, content: RichTextDoc) =>
        request<CommentData>(`/comments/${encodeURIComponent(id)}`, { method: "PATCH", body: { content }, auth: "required" }),
      delete: (id: string) => request<void>(`/comments/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
      /** Sets your vote: 1, -1 or 0 for none. Safe to retry. */
      vote: (id: string, value: 1 | -1 | 0) =>
        request<VoteResponse>(`/comments/${encodeURIComponent(id)}/vote`, { method: "PUT", body: { value }, auth: "required" }),
      /** Sets whether the comment is saved. Safe to retry. */
      save: (id: string, saved: boolean) =>
        request<SaveResponse>(`/comments/${encodeURIComponent(id)}/save`, { method: "PUT", body: { saved }, auth: "required" }),
    },
    media: {
      /** Starts an upload: `PUT` the bytes to the ticket's `uploadUrl`, then `complete`. */
      createUpload: (input: { purpose: MediaPurpose; mimeType: string; size: number }) =>
        post<UploadTicket>("/media/uploads", input, "required"),
      complete: (id: string) =>
        request<UploadStatus>(`/media/uploads/${encodeURIComponent(id)}/complete`, { method: "POST", auth: "required" }),
      /** Every upload's status in one request. */
      statuses: (ids: string[]) => request<UploadStatus[]>("/media/uploads", { query: { ids: ids.join(",") }, auth: "required" }),
    },
    linkPreviews: {
      request: (url: string) => post<LinkPreviewState>("/link-previews", { url }, "required"),
      get: (id: string) => request<LinkPreviewState>(`/link-previews/${encodeURIComponent(id)}`, { auth: "required" }),
    },
    communities: {
      /** Managing a community (#271): rules, the moderator team and its status. */
      settings: {
        get: (name: string) => request<CommunitySettingsResponse>(`/communities/${encodeURIComponent(name)}/settings`, { auth: "required" }),
        addRule: (name: string, input: { title: string; description?: string }) =>
          post<MessageResponse>(`/communities/${encodeURIComponent(name)}/rules`, input, "required"),
        editRule: (name: string, id: string, input: { title: string; description?: string | null }) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/rules/${encodeURIComponent(id)}`, { method: "PATCH", body: input, auth: "required" }),
        deleteRule: (name: string, id: string) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/rules/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
        /** Every rule id, first rule first. */
        reorderRules: (name: string, ids: string[]) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/rules/order`, { method: "PUT", body: { ids }, auth: "required" }),
        /** The flairs authors can pick (#320): active ones in order, and whether new posts need one. */
        flairs: (name: string) => request<CommunityFlairsResponse>(`/communities/${encodeURIComponent(name)}/flairs`),
        /** Adds a flair at the end; `colorHex` null for the community's colour. */
        addFlair: (name: string, input: { name: string; colorHex: string | null }) =>
          post<MessageResponse>(`/communities/${encodeURIComponent(name)}/flairs`, input, "required"),
        /** Renames, recolours, retires (`active: false`) or brings back a flair. */
        editFlair: (name: string, id: string, input: { name?: string; colorHex?: string | null; active?: boolean }) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/flairs/${encodeURIComponent(id)}`, { method: "PATCH", body: input, auth: "required" }),
        /** Deletes a flair no post uses. */
        deleteFlair: (name: string, id: string) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/flairs/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
        /** Every flair id, first flair first. */
        reorderFlairs: (name: string, ids: string[]) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/flairs/order`, { method: "PUT", body: { ids }, auth: "required" }),
        /** Makes a flair required or optional for new posts. Safe to retry. */
        setFlairRequired: (name: string, required: boolean) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/flairs/required`, { method: "PUT", body: { required }, auth: "required" }),
        addModerator: (name: string, username: string, permissions: ModeratorPermissionSet) =>
          post<MessageResponse>(`/communities/${encodeURIComponent(name)}/moderators`, { username, permissions }, "required"),
        /** Send only the permissions to change (#367); the others stay as they are. */
        setPermissions: (name: string, userId: string, permissions: Partial<ModeratorPermissionSet>) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/moderators/${encodeURIComponent(userId)}`, {
            method: "PATCH",
            body: { permissions },
            auth: "required",
          }),
        removeModerator: (name: string, userId: string) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/moderators/${encodeURIComponent(userId)}`, { method: "DELETE", auth: "required" }),
        /** Closes (global moderators need a reason) or reopens. */
        setClosed: (name: string, closed: boolean, reason?: string) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}/status`, { method: "PUT", body: { closed, reason }, auth: "required" }),
        transfer: (name: string, username: string) =>
          post<MessageResponse>(`/communities/${encodeURIComponent(name)}/transfer`, { username }, "required"),
        /** Deletes the community: hides it from everyone, erasing nothing (#399). `confirmName` must be its name. Owner only. */
        delete: (name: string, confirmName: string) =>
          request<MessageResponse>(`/communities/${encodeURIComponent(name)}`, { method: "DELETE", body: { confirmName }, auth: "required" }),
      },
      /** The directory, with your membership (#163): newest or most members first, a page at a time (#207). */
      list: (sort: CommunityDirectorySort = "new", cursor?: string) =>
        request<CommunitiesResponse>("/communities", { query: { sort, cursor } }),
      /** Every community you're in (#426), closed ones included, in no fixed order. */
      joined: () => request<CommunitiesResponse>("/communities", { query: { joined: "true" }, auth: "required" }),
      /** Searches every community (#421), best match first, and says whether that name is free. */
      search: (q: string) => request<CommunitySearchResponse>("/communities", { query: { q } }),
      create: (input: { name: string; description?: string; isNsfw?: boolean }) =>
        post<CreateCommunityResponse>("/communities", input, "required"),
      get: (name: string) => request<CommunityResponse>(`/communities/${encodeURIComponent(name)}`),
      /** The community's posts; with `flair` (a flair id, #320), only that flair's. */
      posts: (name: string, sort: CommunityPostSort = "new", cursor?: string, flair?: string) =>
        request<Page<FeedPostData>>(`/communities/${encodeURIComponent(name)}/posts`, { query: { sort, cursor, flair } }),
      /** Joins (`true`) or leaves (`false`). Safe to retry. */
      setMembership: (name: string, member: boolean) =>
        request<MembershipResponse>(`/communities/${encodeURIComponent(name)}/membership`, {
          method: "PUT",
          body: { member },
          auth: "required",
        }),
      invite: (name: string, username: string) =>
        post<MessageResponse>(`/communities/${encodeURIComponent(name)}/invites`, { username }, "required"),
      /** Schedules an event (moderators); times are ISO strings. */
      createEvent: (name: string, input: { title: string; description?: string; startTime: string; endTime: string; clientKey?: string }) =>
        post<CreateEventResponse>(`/communities/${encodeURIComponent(name)}/events`, input, "required"),
      /** Community moderation (#270): the queue and the daily actions. Moderators only. */
      moderation: {
        /** Reports, posts, comments, bans and mutes, the mod log and your permissions. */
        panel: (name: string) =>
          request<ModerationPanelResponse>(`/communities/${encodeURIComponent(name)}/moderation`, { auth: "required" }),
        /** Reports of one status, a page at a time (#410), with the queue's counts. */
        reports: (name: string, query: { status: ModerationReportStatus; cursor?: string }) =>
          request<ModerationReportsResponse>(`${modPath(name)}/reports`, { query, auth: "required" }),
        /** Dismisses a pending report. */
        dismissReport: (name: string, id: string) =>
          post<MessageResponse>(`${modPath(name)}/reports/${encodeURIComponent(id)}`, { decision: "dismiss" }, "required"),
        /** Resolves a report, removing what it's about, with an action against the reported user. */
        resolveReport: (name: string, id: string, action: ReportUserActionKey, reason?: string) =>
          post<MessageResponse>(`${modPath(name)}/reports/${encodeURIComponent(id)}`, { decision: "resolve", action, reason }, "required"),
        removePost: (name: string, id: string, reason?: string) =>
          post<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/remove`, { reason }, "required"),
        removeComment: (name: string, id: string, reason?: string) =>
          post<MessageResponse>(`${modPath(name)}/comments/${encodeURIComponent(id)}/remove`, { reason }, "required"),
        /** The community's posts, or its pinned ones, newest first, a page at a time (#463). Needs "manage posts". */
        posts: (name: string, query: { filter: ModerationPostFilter; cursor?: string }) =>
          request<ModerationPostsResponse>(`${modPath(name)}/posts`, { query, auth: "required" }),
        /** The community's comments, newest first, a page at a time (#463). Needs "manage posts". */
        comments: (name: string, cursor?: string) =>
          request<ModerationCommentsResponse>(`${modPath(name)}/comments`, { query: { cursor }, auth: "required" }),
        /** What moderators removed, latest first, a page at a time (#454). Needs "manage posts". */
        removedPosts: (name: string, cursor?: string) =>
          request<Page<ModerationRemovedPost>>(`${modPath(name)}/removed/posts`, { query: { cursor }, auth: "required" }),
        removedComments: (name: string, cursor?: string) =>
          request<Page<ModerationRemovedComment>>(`${modPath(name)}/removed/comments`, { query: { cursor }, auth: "required" }),
        /** Brings back a post or comment a moderator removed (#454), and tells its author. */
        restorePost: (name: string, id: string, reason?: string) =>
          post<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/restore`, { reason }, "required"),
        restoreComment: (name: string, id: string, reason?: string) =>
          post<MessageResponse>(`${modPath(name)}/comments/${encodeURIComponent(id)}/restore`, { reason }, "required"),
        /** Pins or unpins. Safe to retry. */
        setPinned: (name: string, id: string, pinned: boolean) =>
          request<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/pin`, { method: "PUT", body: { pinned }, auth: "required" }),
        /** Changes any post's flair (#320; `null` for none), logged as CHANGE_POST_FLAIR. Safe to retry. */
        setPostFlair: (name: string, id: string, flairId: string | null) =>
          request<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/flair`, { method: "PUT", body: { flairId }, auth: "required" }),
        /** Hides or shows one post's link preview (#104). Safe to retry. */
        setLinkPreviewHidden: (name: string, id: string, hidden: boolean) =>
          request<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/link-preview`, {
            method: "PUT",
            body: { hidden },
            auth: "required",
          }),
        /** Global moderators: removes the preview image from every post with this link (#104). */
        removeLinkPreviewImage: (name: string, id: string) =>
          request<MessageResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/link-preview/image`, {
            method: "DELETE",
            auth: "required",
          }),
        /** A removed post's photos: short-lived signed URLs, never cache them. */
        hiddenPhotos: (name: string, id: string) =>
          request<HiddenPhotosResponse>(`${modPath(name)}/posts/${encodeURIComponent(id)}/photos`, { auth: "required" }),
        /** Mutes (for `days`, or until lifted) or bans someone by username. */
        restrict: (name: string, input: { username: string; type: "MUTE" | "BAN"; reason?: string; days?: number }) =>
          post<MessageResponse>(`${modPath(name)}/restrictions`, input, "required"),
        /** Lifts a mute or ban. */
        lift: (name: string, id: string) =>
          request<MessageResponse>(`${modPath(name)}/restrictions/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
      },
    },
    events: {
      /** Sets whether you're going. Safe to retry. */
      rsvp: (id: string, going: boolean) =>
        request<RsvpResponse>(`/events/${encodeURIComponent(id)}/rsvp`, { method: "PUT", body: { going }, auth: "required" }),
    },
    /** Community invites sent to you (#163). */
    invites: {
      /** Accepts (joins) or declines. */
      answer: (id: string, accept: boolean) =>
        request<InviteResponse>(`/invites/${encodeURIComponent(id)}`, { method: "PUT", body: { accept }, auth: "required" }),
    },
    /** Site-wide reports (#464), for global moderators with an authenticator app. */
    platformModeration: {
      /** Reports of one status, a page at a time, with the queue's counts. */
      reports: (query: { status: ModerationReportStatus; cursor?: string }) =>
        request<PlatformReportsResponse>("/moderation/reports", { query, auth: "required" }),
      decide: (id: string, input: PlatformDecisionInput) =>
        post<MessageResponse>(`/moderation/reports/${encodeURIComponent(id)}`, input, "required"),
      /** The reported message and the ones around it. Every call is logged as evidence access: call it once per opening, and never cache it. */
      openMessages: (id: string) =>
        post<ReportedMessageContext>(`/moderation/reports/${encodeURIComponent(id)}/messages`, {}, "required"),
    },
    /** Reports (#113) on posts, comments and users. */
    reports: {
      /** What the form can offer: the community's rules, if any. */
      options: (target: ReportTargetRef) =>
        request<ReportOptionsResponse>("/reports/options", { query: { kind: target.kind, id: target.id }, auth: "required" }),
      /** Files a report. Repeating one that is still open changes nothing (`duplicate`). */
      create: (target: ReportTargetRef, input: ReportInput) =>
        post<ReportResponse>("/reports", { kind: target.kind, id: target.id, ...input }, "required"),
    },
    /** Profiles (#163). */
    users: {
      get: (username: string) => request<UserProfileResponse>(`/users/${encodeURIComponent(username)}`),
      posts: (username: string, cursor?: string) =>
        request<Page<FeedPostData>>(`/users/${encodeURIComponent(username)}/posts`, { query: { cursor } }),
      comments: (username: string, cursor?: string) =>
        request<Page<ProfileComment>>(`/users/${encodeURIComponent(username)}/comments`, { query: { cursor } }),
    },
    /** Direct messages (#59, #341): your conversations. */
    conversations: {
      /** Newest first, 30 at a time. */
      list: (cursor?: string) => request<InboxResponse>("/conversations", { query: { cursor }, auth: "required" }),
      /** 50 messages, oldest first; `cursor` loads older ones. */
      get: (id: string, cursor?: string) =>
        request<ConversationResponse>(`/conversations/${encodeURIComponent(id)}`, { query: { cursor }, auth: "required" }),
      reply: (id: string, body: string, clientKey?: string) =>
        post<SendMessageResponse>(`/conversations/${encodeURIComponent(id)}/messages`, { body, clientKey }, "required"),
      /** Marks it read up to the message `upTo` (all of it without one), with its notification. */
      read: (id: string, upTo?: string) =>
        request<void>(`/conversations/${encodeURIComponent(id)}/read`, { method: "PUT", query: { upTo }, auth: "required" }),
    },
    /** Direct messages (#59, #341): one message. */
    messages: {
      /** Messages someone, starting the conversation if there is none. */
      send: (to: string, body: string, clientKey?: string) =>
        post<SendMessageResponse>("/messages", { to, body, clientKey }, "required"),
      /** Your own message: both people see "Message deleted". */
      delete: (id: string) => request<void>(`/messages/${encodeURIComponent(id)}`, { method: "DELETE", auth: "required" }),
      /** For the Message button on a profile. */
      canMessage: (userId: string) =>
        request<MessageEligibility>(`/messages/can-message/${encodeURIComponent(userId)}`, { auth: "required" }),
    },
    /**
     * The live stream (#341) is read with a streaming fetch, outside this
     * client's timeout: this gives its address and a current access token
     * (refreshed first when it's about to expire), or null when signed out.
     * `headers` go with it, like with every other request (#432).
     */
    stream: {
      url: `${base}/api/v1/stream`,
      accessToken,
      headers: options.headers ?? {},
    },
    /** Search (#268), the web's search page and quick search. */
    search: {
      /** One page (1–10) of `type` results for `q`, optionally inside one community. */
      run: (input: { q: string; type?: SearchType; sort?: SearchSort; page?: number; community?: string }) =>
        request<SearchResponse>("/search", {
          query: { q: input.q, type: input.type, sort: input.sort, page: input.page?.toString(), community: input.community },
        }),
      /** The best few communities, people and posts while typing. */
      suggestions: (q: string, community?: string) => request<SearchSuggestionsResponse>("/search/suggestions", { query: { q, community } }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
