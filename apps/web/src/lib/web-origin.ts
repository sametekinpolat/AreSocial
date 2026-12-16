import { headers } from "next/headers";
import { auth } from "@/auth";
import { originFromHeaders, runWithOrigin } from "@/lib/origin";

/**
 * Runs a server action's work with this browser's origin (#267): its
 * address, port, user agent and WebSession. Kept apart from lib/origin.ts so
 * services and the worker don't load Auth.js.
 */
export async function withWebOrigin<T>(work: () => Promise<T>): Promise<T> {
  const [h, session] = await Promise.all([headers(), auth()]);
  return runWithOrigin(originFromHeaders(h, "WEB", { webSessionId: session?.user?.sessionId }), work);
}
