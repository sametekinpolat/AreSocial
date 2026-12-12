import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth-redirect";

export const dynamic = "force-dynamic";

/**
 * "My profile" without knowing the username: the sidebar's Profile link for
 * guests points here (via login), so after signing in they land on their own
 * profile rather than the home feed (#148).
 */
export default async function MyProfilePage() {
  const session = await auth();
  const username = session?.user?.username;
  redirect(username ? `/u/${username}` : loginHref("/profile"));
}
