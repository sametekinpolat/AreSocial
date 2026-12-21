import NextAuth from "next-auth";
import { CredentialsSignin, customFetch } from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/auth.config";
import { checkSessionToken } from "@/lib/services/session-version";
import { verifyPasswordLogin } from "@/lib/services/login";
import { LoginSchema } from "@aresocial/shared/validations/auth";
import { OAUTH_NOT_LINKED, onProviderLinked, providerSignInAllowed } from "@/lib/services/sign-in-methods";
import { signInAfterVerification } from "@/lib/services/signup-proof";
import type { Adapter } from "next-auth/adapters";
import { githubIPv4Fetch, githubUserinfoRequest } from "@/lib/github-fetch";
import { microsoftProvider } from "@/lib/auth/microsoft";
import { isProviderConfigured } from "@/lib/auth-providers";
import { cookies, headers } from "next/headers";
import { decode } from "next-auth/jwt";
import { cache } from "react";
import { ipFromHeaders } from "@/lib/request-ip";
import { SIGNED_OUT_COOKIE, SIGNED_OUT_COOKIE_MAX_AGE_S, UNKNOWN_REASON } from "@/lib/signed-out";
import {
  checkWebSession,
  endWebSession,
  WEB_SESSION_MAX_AGE_S,
  webSessionEndReason,
  type ClientInfo,
} from "@/lib/services/sessions";

/** Too many failed sign-ins for this account (#160). `code` reaches loginAction. */
export class AccountRateLimited extends CredentialsSignin {
  code = "rate_limited";
}

/**
 * Providers never create accounts (#274): every account signs up with its
 * university email. The signIn callback already turns away unlinked
 * provider sign-ins (providerSignInAllowed); this is the backstop, so no
 * path through Auth.js can create a user. Linking in Settings creates none.
 */
function noAccountCreation(adapter: Adapter): Adapter {
  return {
    ...adapter,
    createUser() {
      throw new Error("Accounts are created by signing up with a university email (#274).");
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
 * The WebSession id in the browser's current session cookie, if any. Read
 * on sign-in so connecting a provider in Settings (#147), which signs in
 * again, keeps the browser's session row (#266), and by the live event
 * stream (#59), which checks that row again while it stays open.
 */
export async function previousSid(): Promise<string | undefined> {
  try {
    const jar = await cookies();
    for (const name of ["__Secure-authjs.session-token", "authjs.session-token"]) {
      const raw = jar.get(name)?.value;
      if (!raw) continue;
      const token = await decode({ token: raw, secret: process.env.AUTH_SECRET!, salt: name });
      return typeof token?.sid === "string" ? token.sid : undefined;
    }
  } catch {
    // No request, or an unreadable cookie: a fresh session it is.
  }
  return undefined;
}

/** The account signed in in this browser, if any: a provider sign-in then links to it (#147). */
async function signedInUserId(): Promise<string | null> {
  try {
    const jar = await cookies();
    for (const name of ["__Secure-authjs.session-token", "authjs.session-token"]) {
      const raw = jar.get(name)?.value;
      if (!raw) continue;
      const token = await decode({ token: raw, secret: process.env.AUTH_SECRET!, salt: name });
      return typeof token?.sub === "string" ? token.sub : null;
    }
  } catch {
    // No request, or an unreadable cookie: nobody is signed in.
  }
  return null;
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

export const { handlers, signIn, signOut, auth, unstable_update } = NextAuth({
  ...authConfig,
  adapter: noAccountCreation(PrismaAdapter(prisma)),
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

        // Shared with the mobile API: constant-time miss, per-account limit (#160).
        const result = await verifyPasswordLogin(parsed.data.identifier, parsed.data.password);
        if (!result.ok) {
          if (result.reason === "RATE_LIMITED") throw new AccountRateLimited();
          return null;
        }

        const { account } = result;
        return {
          id: account.id,
          name: account.name,
          email: account.email,
          username: account.username ?? undefined,
          mustSetPassword: account.mustSetPassword,
          mustChooseUsername: account.mustChooseUsername,
        };
      }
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
        return {
          id: account.id,
          name: account.name,
          email: account.email,
          username: account.username ?? undefined,
          mustSetPassword: account.mustSetPassword,
          mustChooseUsername: account.mustChooseUsername,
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
      const checked = await checkSessionToken(token, {
        signedIn,
        trigger: params.trigger,
        session: params.session,
        client: await requestClient(),
        previousSid: signedIn ? await previousSid() : undefined,
        // Right after sign-up the account is brand new: no alert.
        notify: params.account?.provider !== "email-verification",
        checkWebSession: (sid, userId, client) => checkWebSessionOnce(sid, userId, client.ip, client.userAgent),
      });
      // A session that was valid and has now ended: tell the browser (#303).
      if (!checked && !signedIn && token.id) await markSignedOut(token.sid, token.id);
      return checked;
    },
    async signIn({ user, account }) {
      // Providers never create accounts (#274): an unlinked provider
      // account signs in nobody, unless someone signed in is linking it.
      if (account && (account.type === "oauth" || account.type === "oidc")) {
        const allowed = await providerSignInAllowed({
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          signedInUserId: await signedInUserId(),
        });
        if (!allowed) return `/login?error=${OAUTH_NOT_LINKED}`;
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerified: true, email: true, mustSetPassword: true, mustChooseUsername: true },
      });

      // If the user's email is unverified, block them or redirect based on their provider.
      // This checks regardless of whether they have a username or not, securing github users too.
      if (dbUser && !dbUser.emailVerified) {
          if (account?.provider === "credentials") {
             throw new Error("AccessDenied");
          } else {
             return `/verify-email?email=${encodeURIComponent(dbUser.email!)}`;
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
