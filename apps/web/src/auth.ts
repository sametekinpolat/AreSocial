import NextAuth from "next-auth";
import { CredentialsSignin, customFetch } from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/auth.config";
import { checkBrowserSession, checkSessionToken, type BrowserSession } from "@/lib/services/session-version";
import { checkNetworkRateLimit, loginCodeRateLimit } from "@/lib/rate-limit";
import { LOGIN_LIMITED, verifyPasswordLogin, type LoginLimit } from "@/lib/services/login";
import { LoginSchema } from "@aresocial/shared/validations/auth";
import { mayConnect, onProviderLinked, providerSignInError, SESSION_ENDED } from "@/lib/services/sign-in-methods";
import { signInAfterVerification } from "@/lib/services/signup-proof";
import { beginSecondStep, completeSecondStep, twoFactorEnabled } from "@/lib/services/two-factor";
import type { TwoFactorMethodName } from "@aresocial/shared/validations/two-factor";
import type { ServiceErrorCode } from "@aresocial/shared/result";
import type { Adapter } from "next-auth/adapters";
import { githubIPv4Fetch, githubUserinfoRequest } from "@/lib/github-fetch";
import { microsoftProvider } from "@/lib/auth/microsoft";
import { isProviderConfigured } from "@/lib/auth-providers";
import { cookies, headers } from "next/headers";
import { decode, type JWT } from "next-auth/jwt";
import { cache } from "react";
import { checkedSession, reportFailedCheck, withSessionCheck } from "@/lib/session-check";
import { ipFromHeaders, UNKNOWN_IP } from "@/lib/request-ip";
import { isSessionCookie } from "@/lib/session-cookie";
import { SIGNED_OUT_COOKIE, SIGNED_OUT_COOKIE_MAX_AGE_S, UNKNOWN_REASON } from "@/lib/signed-out";
import {
  checkWebSession,
  endWebSession,
  WEB_SESSION_MAX_AGE_S,
  webSessionEndReason,
  type ClientInfo,
} from "@/lib/services/sessions";

/** Too many logins, for this account (#160) or from this network (#406). `userMessage` is for the page. */
export class LoginRateLimited extends CredentialsSignin {
  code = "rate_limited";
  readonly userMessage: string;
  constructor(limit: LoginLimit) {
    super();
    this.userMessage = LOGIN_LIMITED[limit];
  }
}

/**
 * The password was right and the account uses two-factor authentication
 * (#348): no session yet. loginAction returns the challenge to the page,
 * which asks for a code and signs in with the "two-factor" provider.
 */
export class TwoFactorRequired extends CredentialsSignin {
  code = "two_factor_required";
  constructor(readonly secondStep: { challenge: string; expiresAt: Date; methods: TwoFactorMethodName[] }) {
    super();
  }
}

/** The account's sessions were ended between the code and the new session (#396). */
const SIGN_IN_EXPIRED = "This sign-in has expired. Enter your password again.";

/** The code step failed; `message` is for the page. `code` says whether to go back to the password. */
export class TwoFactorFailed extends CredentialsSignin {
  constructor(readonly reason: ServiceErrorCode, readonly userMessage: string) {
    super();
    this.code = reason === "NOT_FOUND" ? "two_factor_expired" : "two_factor_failed";
  }
}

/** The remembered-device cookie (#348): httpOnly, sent only to this site. */
export const TRUSTED_DEVICE_COOKIE = "aresocial.trusted-device";

async function trustedDeviceCookie(): Promise<string | null> {
  try {
    return (await cookies()).get(TRUSTED_DEVICE_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

/**
 * Providers never create accounts (#274): every account signs up with its
 * university email. And only an active session that confirmed it in Settings
 * can link one (#392); Auth.js itself links to whoever the cookie names,
 * even if that session has ended. The signIn callback already turns both
 * away (providerSignInError); this is the backstop where the rows are
 * written, so no path through Auth.js gets around it.
 */
function guardedAdapter(adapter: Adapter): Adapter {
  return {
    ...adapter,
    createUser() {
      throw new Error("Accounts are created by signing up with a university email (#274).");
    },
    async linkAccount(account) {
      if (!mayConnect(await browserSession(), account, await connectProofCookie())) {
        throw new Error("Connecting a provider needs an active session that confirmed it in Settings (#392).");
      }
      await adapter.linkAccount!(account);
      await clearCookies((name) => name === CONNECT_PROOF_COOKIE);
    },
  };
}

/** The address and browser of the request auth() runs in, when there is one. */
async function requestClient(): Promise<ClientInfo> {
  try {
    const h = await headers();
    return { ip: ipFromHeaders(h), userAgent: h.get("user-agent") };
  } catch {
    return { ip: null, userAgent: null };
  }
}

/**
 * What the browser's session cookie says, if it has a readable one. It only
 * decodes: the session may have ended, so never act on this alone.
 */
async function sessionCookieToken(): Promise<JWT | null> {
  try {
    const jar = await cookies();
    for (const name of ["__Secure-authjs.session-token", "authjs.session-token"]) {
      const raw = jar.get(name)?.value;
      if (raw) return await decode({ token: raw, secret: process.env.AUTH_SECRET!, salt: name });
    }
  } catch {
    // No request, or an unreadable cookie: nobody is signed in.
  }
  return null;
}

/**
 * The WebSession id in the browser's current session cookie, if any. Read
 * on sign-in so connecting a provider in Settings (#147), which signs in
 * again, keeps the browser's session row (#266), and by the live event
 * stream (#59), which checks that row again while it stays open.
 */
export async function previousSid(): Promise<string | undefined> {
  const token = await sessionCookieToken();
  return typeof token?.sid === "string" ? token.sid : undefined;
}

/** The session in this browser, checked against the database now (#392). */
async function browserSession(): Promise<BrowserSession> {
  return checkBrowserSession(await sessionCookieToken(), await requestClient());
}

/** The proof that Settings asked for the password before connecting a provider (#392). */
export const CONNECT_PROOF_COOKIE = "aresocial.connect-proof";

async function connectProofCookie(): Promise<string | undefined> {
  return (await cookies()).get(CONNECT_PROOF_COOKIE)?.value;
}

/** Removes cookies from the browser; only where cookies can be written (actions and route handlers). */
async function clearCookies(which: (name: string) => boolean) {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    // A __Secure- cookie can only be replaced by a secure one.
    if (which(name)) jar.set(name, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: name.startsWith("__Secure-") });
  }
}

/**
 * Tells the browser its session just ended, and why (#303): the client
 * watches for this cookie and switches to signed-out. Only server actions
 * and route handlers can set cookies; a page render can't, and its next
 * session refetch sets it instead.
 */
async function markSignedOut(sid: unknown, userId: string) {
  try {
    const reason = await webSessionEndReason(sid, userId);
    const jar = await cookies();
    jar.set(SIGNED_OUT_COOKIE, reason ?? UNKNOWN_REASON, {
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: false,
      maxAge: SIGNED_OUT_COOKIE_MAX_AGE_S,
    });
  } catch {
    // A page render (cookies are read-only there) or no request at all.
  }
}

/**
 * One session lookup per request (#266): a page can call auth() from its
 * layout and its components alike. cache() only memoises within a request.
 */
const checkWebSessionOnce = cache(
  (sid: unknown, userId: string, ip: string | null, userAgent: string | null) =>
    checkWebSession(sid, userId, { ip, userAgent })
);

const nextAuth = NextAuth({
  ...authConfig,
  adapter: guardedAdapter(PrismaAdapter(prisma)),
  session: { strategy: "jwt", maxAge: WEB_SESSION_MAX_AGE_S },
  providers: [
    // OAuth providers exist only when their keys are set (#38): without
    // them nothing can start a sign-in, and no page offers one.
    ...(isProviderConfigured("github")
      ? [
          GitHubProvider({
            clientId: process.env.AUTH_GITHUB_ID,
            clientSecret: process.env.AUTH_GITHUB_SECRET,
            // Only GitHub sign-in goes over this IPv4 fetch; the rest of the
            // server keeps the normal fetch (#210).
            [customFetch]: githubIPv4Fetch,
            userinfo: { url: "https://api.github.com/user", request: githubUserinfoRequest },
          }),
        ]
      : []),
    ...(isProviderConfigured("microsoft-entra-id") ? [microsoftProvider()] : []),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or Username", type: "text", placeholder: "you@example.com" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const parsed = LoginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // Shared with the mobile API: constant-time miss and all limits (#160, #406).
        const client = await requestClient();
        const result = await verifyPasswordLogin(parsed.data.identifier, parsed.data.password, client.ip ?? UNKNOWN_IP);
        if (!result.ok) {
          if (result.reason !== "INVALID") throw new LoginRateLimited(result.reason);
          return null;
        }

        const { account } = result;
        // Two-factor authentication (#348): a correct password alone signs
        // in only on a remembered device. Elsewhere it gives a challenge.
        const secondStep = await beginSecondStep(
          account,
          { kind: "web", userAgent: client.userAgent },
          await trustedDeviceCookie()
        );
        if (secondStep.needed) throw new TwoFactorRequired(secondStep);

        return {
          id: account.id,
          name: account.name,
          email: account.email,
          username: account.username ?? undefined,
          mustSetPassword: account.mustSetPassword,
          mustChooseUsername: account.mustChooseUsername,
          sessionVersion: account.sessionVersion,
        };
      }
    }),
    // The second step (#348): the challenge from a correct password, and a
    // code. loginTwoFactorAction makes the remembered-device token, passes
    // it here, and sets the cookie once the sign-in has succeeded.
    CredentialsProvider({
      id: "two-factor",
      name: "Two-factor code",
      credentials: { challenge: {}, code: {}, rememberDevice: {}, trustedDeviceToken: {} },
      async authorize(credentials) {
        const client = await requestClient();
        const { success: allowed } = await checkNetworkRateLimit(loginCodeRateLimit, client.ip ?? UNKNOWN_IP);
        if (!allowed) throw new TwoFactorFailed("RATE_LIMITED", LOGIN_LIMITED.NETWORK_BUSY);
        const token = typeof credentials?.trustedDeviceToken === "string" ? credentials.trustedDeviceToken : undefined;
        const result = await completeSecondStep(
          { challenge: credentials?.challenge, code: credentials?.code, rememberDevice: credentials?.rememberDevice },
          { kind: "web", userAgent: client.userAgent },
          { trustedDeviceToken: token }
        );
        if (!result.ok) throw new TwoFactorFailed(result.code, result.error);
        const { account, note } = result.data;
        return {
          id: account.id,
          name: account.name,
          email: account.email,
          username: account.username ?? undefined,
          mustSetPassword: account.mustSetPassword,
          mustChooseUsername: account.mustChooseUsername,
          sessionVersion: account.sessionVersion,
          twoFactorNote: note,
        };
      },
    }),
    // Opening the verification link in the browser that registered (#155).
    // Needs both the emailed token and that browser's proof cookie; the
    // server action on /verify supplies them (see signup-proof.ts).
    CredentialsProvider({
      id: "email-verification",
      name: "Email verification",
      credentials: { token: {}, proof: {} },
      async authorize(credentials) {
        const account = await signInAfterVerification(credentials?.token, credentials?.proof);
        if (!account) return null;
        // Only brand-new accounts get here; never skip a second step (#348).
        if (await twoFactorEnabled(account.id)) return null;
        return {
          id: account.id,
          name: account.name,
          email: account.email,
          username: account.username ?? undefined,
          mustSetPassword: account.mustSetPassword,
          mustChooseUsername: account.mustChooseUsername,
          sessionVersion: account.sessionVersion,
        };
      },
    }),
  ],
  events: {
    // Connecting a provider in Settings (#147); also runs on OAuth sign-up,
    // where onProviderLinked sends nothing.
    async linkAccount({ user, account }) {
      if (user.id) await onProviderLinked(user.id, account.provider).catch((error) => console.error("linkAccount:", error));
    },
    // Signing out ends this browser's row in Settings → Devices (#266).
    async signOut(message) {
      const sid = "token" in message ? message.token?.sid : undefined;
      if (sid) await endWebSession(sid, "LOGOUT").catch((error) => console.error("signOut:", error));
    },
  },
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      // Drops tokens issued before a password reset or change (Node only:
      // the proxy runs authConfig without Prisma).
      const signedIn = Boolean(params.user);
      const check = checkSessionToken(token, {
        signedIn,
        trigger: params.trigger,
        session: params.session,
        client: await requestClient(),
        previousSid: signedIn ? await previousSid() : undefined,
        // Right after sign-up the account is brand new: no alert.
        notify: params.account?.provider !== "email-verification",
        // How the second step was passed, for the sign-in email (#348).
        twoFactorNote: params.user?.twoFactorNote,
        sessionVersion: params.user?.sessionVersion,
        checkWebSession: (sid, userId, client) => checkWebSessionOnce(sid, userId, client.ip, client.userAgent),
      });
      let checked: JWT | null;
      try {
        checked = await check;
      } catch (error) {
        // Not an answer: the session may be fine. Keep its cookie, and let the wrappers below refuse the request (#388).
        if (signedIn || !reportFailedCheck(error)) throw error;
        return token;
      }
      // Auth.js would report a sign-in without a session as a success (#396).
      if (!checked && signedIn && params.account?.type === "credentials") {
        if (params.account.provider === "two-factor") throw new TwoFactorFailed("NOT_FOUND", SIGN_IN_EXPIRED);
        throw new CredentialsSignin();
      }
      // A session that was valid and has now ended: tell the browser (#303).
      if (!checked && !signedIn && token.id) await markSignedOut(token.sid, token.id);
      return checked;
    },
    async signIn({ user, account }) {
      // Providers never create accounts (#274): an unlinked provider
      // account signs in nobody, unless an active session is connecting it (#392).
      if (account && (account.type === "oauth" || account.type === "oidc")) {
        const error = await providerSignInError({
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          session: await browserSession(),
          connectProof: await connectProofCookie(),
        });
        // The proxy can't see that a session ended: with its cookie still
        // there, it would send /login to Settings and lose the message.
        if (error === SESSION_ENDED) await clearCookies(isSessionCookie);
        if (error) return `/login?error=${error}`;
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerified: true, mustSetPassword: true, mustChooseUsername: true },
      });

      // If the user's email is unverified, block them or redirect based on their provider.
      // This checks regardless of whether they have a username or not, securing github users too.
      if (dbUser && !dbUser.emailVerified) {
          if (account?.provider === "credentials") {
             throw new Error("AccessDenied");
          } else {
             // Without the address (#487): the page then says to log in for a new link.
             return "/verify-email";
          }
      }

      // OAuth providers don't go through authorize(), so mustSetPassword won't be on the
      // user object — stamp it here so the jwt callback can write it into the token.
      if (dbUser?.mustSetPassword) {
        user.mustSetPassword = true;
      }
      if (dbUser?.mustChooseUsername) {
        user.mustChooseUsername = true;
      }

      return true;
    },
  }
});

export const { signIn, signOut } = nextAuth;

/**
 * The signed-in session, or null when there is none or it has ended. Throws
 * SessionCheckError when it couldn't be checked (#388), so no caller can take
 * that for a guest: pages show the error view, actions fail and
 * `withUnavailable` routes answer 503.
 */
export const auth = () => checkedSession(() => nextAuth.auth());

export const unstable_update: typeof nextAuth.unstable_update = (data) =>
  checkedSession(() => nextAuth.unstable_update(data));

export const handlers = {
  GET: withSessionCheck(nextAuth.handlers.GET),
  POST: withSessionCheck(nextAuth.handlers.POST),
};
