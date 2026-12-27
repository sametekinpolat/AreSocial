import type { Metadata } from "next";
import { auth } from "@/auth";
import { SearchPageClient } from "@/components/search/search-page-client";
import { readDated } from "@/lib/dated";
import { getRequestIp } from "@/lib/request-ip";
import { search } from "@/lib/services/search";
import { parseSearchParams } from "@aresocial/shared/validations/search";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { q } = parseSearchParams(await searchParams);
  return { title: q ? `Search: ${q}` : "Search" };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = parseSearchParams(await searchParams);
  const session = await auth();
  const viewer = { viewerId: session?.user?.id ?? null, ip: await getRequestIp() };
  const { value: result, asOf } = await readDated(() => search(params, viewer));

  return (
    <SearchPageClient
      params={params}
      results={result.ok ? result.data : null}
      asOf={asOf}
      error={result.ok ? null : result.error}
    />
  );
}
