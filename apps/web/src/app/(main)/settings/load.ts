import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth-redirect";
import { getAccountSettings } from "@/lib/services/settings";

/** The signed-in user's settings, or a redirect to log in. */
export async function loadSettings(section: string) {
  const session = await auth();
  const userId = session?.user?.id;
  const sid = session?.user?.sessionId;
  const settings = userId ? await getAccountSettings(userId, sid ? { kind: "web", id: sid } : null) : null;
  if (!settings) redirect(loginHref(`/settings/${section}`));
  return settings;
}
