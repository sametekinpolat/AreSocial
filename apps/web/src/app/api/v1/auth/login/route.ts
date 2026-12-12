import { readJson, respond } from "@/lib/api/respond";
import { getRequestIp } from "@/lib/request-ip";
import { mobileLogin } from "@/lib/services/mobile-auth";

/** Mobile sign-in with email/username and password (#160). Body: identifier, password, deviceName, platform. */
export async function POST(request: Request) {
  return respond(await mobileLogin(await readJson(request), await getRequestIp()));
}
