import { appleAppSiteAssociation } from "@/lib/app-links";

/** iOS Universal Links (#272). Served as JSON with no extension, as Apple asks. */
export function GET() {
  const body = appleAppSiteAssociation();
  if (!body) return new Response("Not found", { status: 404 });
  return Response.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
