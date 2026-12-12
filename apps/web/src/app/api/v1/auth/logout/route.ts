import { readJson, respond } from "@/lib/api/respond";
import { mobileLogout } from "@/lib/services/mobile-auth";

/** Ends this device's session (#160). Body: refreshToken. Works with an expired access token. */
export async function POST(request: Request) {
  return respond(await mobileLogout(await readJson(request)), 204);
}
