import type { NextAuthConfig } from "next-auth";
import { safeCallbackUrl } from "@/lib/auth-redirect";
import { LEGAL_PAGES } from "@aresocial/shared/legal";

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  providers: [], // Configured in auth.ts due to Prisma adapter constraints
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isAuthRoute = ['/login', '/register', '/forgot-password'].some((path) => nextUrl.pathname.startsWith(path));
      const isOnboardingRoute = nextUrl.pathname.startsWith('/onboarding') || nextUrl.pathname.startsWith('/verify');

      if (isAuthRoute) {
        // A signed-in user only reaches /login?error=… when connecting a
        // provider in Settings failed (#147), e.g. that GitHub account
        // belongs to someone else. Show it there instead of dropping it.
        const error = nextUrl.searchParams.get('error');
        if (isLoggedIn && error && nextUrl.pathname.startsWith('/login')) {
          const to = new URL('/settings/account', nextUrl);
          to.searchParams.set('signInError', error);
          to.hash = 'sign-in-methods';
          return Response.redirect(to);
        }
        if (isLoggedIn) {
          // Already signed in (e.g. a link was followed while the session loaded): go where they meant to.
          return Response.redirect(new URL(safeCallbackUrl(nextUrl.searchParams.get('callbackUrl')), nextUrl));
        }
        return true;
      }

      // Terms, Privacy, FAQ and About are readable by everyone, whatever the
      // account still has to do (#307): the gates below may link to them.
      if (LEGAL_PAGES.some((page) => nextUrl.pathname === page.path)) return true;

      // An account waiting for deletion (#144) sees only the screen that lets
      // it cancel or sign out.
      const isDeletionRoute = nextUrl.pathname === '/account-deletion';
      if (isLoggedIn && auth.user.deletionScheduledAt && !isDeletionRoute) {
        return Response.redirect(new URL('/account-deletion', nextUrl));
      }

      // Force first-time admin to set a secure password before anything else.
      if (isLoggedIn && auth.user.mustSetPassword && !isOnboardingRoute) {
        return Response.redirect(new URL('/onboarding/set-password', nextUrl));
      }

      // Usernames that broke the rules added in #140 must be replaced first.
      if (isLoggedIn && auth.user.mustChooseUsername && !isOnboardingRoute) {
        return Response.redirect(new URL('/onboarding/username', nextUrl));
      }

      return true;
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        // Confirming account deletion without a password needs a recent
        // sign-in with the linked provider (#144).
        // A two-factor code is a password sign-in too (#348).
        token.oauthSignedInAt = account && !['credentials', 'two-factor'].includes(account.provider) ? Date.now() : undefined;
        token.username = user.username;
        token.mustSetPassword = user.mustSetPassword;
        token.mustChooseUsername = user.mustChooseUsername;
      }
      // Nothing is read from an update() payload here: the browser writes it
      // (#198). checkSessionToken (auth.ts, Node only) reloads username,
      // mustSetPassword and mustChooseUsername from the database instead.
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string | undefined;
        session.user.mustSetPassword = token.mustSetPassword as boolean | undefined;
        session.user.mustChooseUsername = token.mustChooseUsername as boolean | undefined;
        session.user.deletionScheduledAt = token.deletionScheduledAt;
        session.user.oauthSignedInAt = token.oauthSignedInAt;
        session.user.sessionId = token.sid;
      }
      return session;
    }
  },
} satisfies NextAuthConfig;
