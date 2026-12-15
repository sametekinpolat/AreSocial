import type { NextAuthConfig } from "next-auth";
import { safeCallbackUrl } from "@/lib/auth-redirect";

export const authConfig = {
  pages: {
    signIn: "/login",
    newUser: "/onboarding",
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

      // Force first-time admin to set a secure password before anything else.
      if (isLoggedIn && auth.user.mustSetPassword && !isOnboardingRoute) {
        return Response.redirect(new URL('/onboarding/set-password', nextUrl));
      }

      // Usernames that broke the rules added in #140 must be replaced first.
      if (isLoggedIn && auth.user.mustChooseUsername && !isOnboardingRoute) {
        return Response.redirect(new URL('/onboarding/username', nextUrl));
      }

      // If logged in but no username (meaning they haven't finished onboarding)
      // Force them to onboarding.
      if (isLoggedIn && !auth.user.username && !isOnboardingRoute) {
         return Response.redirect(new URL('/onboarding', nextUrl));
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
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
      }
      return session;
    }
  },
} satisfies NextAuthConfig;
