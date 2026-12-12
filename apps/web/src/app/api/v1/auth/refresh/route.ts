import { readJson, respond } from "@/lib/api/respond";
import { getRequestIp } from "@/lib/request-ip";
import { mobileRefresh } from "@/lib/services/mobile-auth";

/** Swaps a refresh token for new tokens (#160). Store the new refresh token: the old one stops working. */
export async function POST(request: Request) {
  return respond(await mobileRefresh(await readJson(request), await getRequestIp()));
}
