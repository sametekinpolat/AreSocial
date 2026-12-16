import { androidAssetLinks } from "@/lib/app-links";

/** Android App Links (#272): lets the installed app open this site's links. */
export function GET() {
  const body = androidAssetLinks();
  if (!body) return new Response("Not found", { status: 404 });
  return Response.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
