import NextAuth from "next-auth";
import type { NextRequest } from "next/server";
import { authConfig } from "@/auth.config";
import { withoutSessionRefresh } from "@/lib/session-cookie";

const authProxy = NextAuth(authConfig).auth;

/** Auth.js checks the route; the session cookie is left to the Node side (see withoutSessionRefresh). */
export default async function proxy(request: NextRequest, event: unknown) {
  // @ts-expect-error -- next-auth types its inline proxy form for NextAuthRequest; a NextRequest is what it gets.
  const response: Response = await authProxy(request, event);
  return withoutSessionRefresh(response);
}

export const config = {
  // https://nextjs.org/docs/app/api-reference/file-conventions/proxy#matcher
  // .well-known (#272) is read by Android and iOS signed out; it never redirects.
  matcher: ['/((?!api|\\.well-known|_next/static|_next/image|.*\\.png$).*)'],
};
