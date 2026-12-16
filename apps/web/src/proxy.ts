import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export default NextAuth(authConfig).auth;

export const config = {
  // https://nextjs.org/docs/app/api-reference/file-conventions/proxy#matcher
  // .well-known (#272) is read by Android and iOS signed out; it never redirects.
  matcher: ['/((?!api|\\.well-known|_next/static|_next/image|.*\\.png$).*)'],
};