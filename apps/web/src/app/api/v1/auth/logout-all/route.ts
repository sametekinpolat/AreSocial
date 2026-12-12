import { respond } from "@/lib/api/respond";
import { authenticateBearer, mobileLogoutEverywhere } from "@/lib/services/mobile-auth";

/** Signs the account out on every device, web included (#160). Needs a valid access token. */
export async function POST(request: Request) {
  const auth = await authenticateBearer(request, { allowIncompleteOnboarding: true });
  if (!auth.ok) return respond(auth);
  return respond(await mobileLogoutEverywhere(auth.data.userId), 204);
}
