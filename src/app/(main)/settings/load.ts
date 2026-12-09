import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAccountSettings } from "@/lib/services/settings";

/** The signed-in user's settings, or a redirect to log in. */
export async function loadSettings(section: string) {
  const session = await auth();
  const userId = session?.user?.id;
  const settings = userId ? await getAccountSettings(userId) : null;
  if (!settings) redirect(`/login?callbackUrl=${encodeURIComponent(`/settings/${section}`)}`);
  return settings;
}
