import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import type { SearchType } from "@aresocial/shared/validations/search";

/**
 * The body of every "not found" page (#143): what's missing, a way to look
 * for it, and links back into the app. A plain GET form to /search, so it
 * works without JavaScript.
 */
export function NotFoundView({
  icon,
  title,
  description,
  searchType,
  searchLabel = "Search AreSocial",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  /** Which results tab the search box opens. */
  searchType?: SearchType;
  searchLabel?: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[560px] px-3 py-10 md:px-6 md:py-16">
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          <div className="flex w-full flex-col items-center gap-4">
            <form action="/search" method="get" role="search" className="flex w-full max-w-sm gap-2">
              {searchType && searchType !== "posts" && <input type="hidden" name="type" value={searchType} />}
              <Input name="q" type="search" aria-label={searchLabel} placeholder={searchLabel} required />
              <Button type="submit" variant="soft" size="md" aria-label="Search">
                <Search />
              </Button>
            </form>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="md">
                <Link href="/">Go home</Link>
              </Button>
              <Button asChild variant="outline" size="md">
                <Link href="/communities">Browse communities</Link>
              </Button>
            </div>
          </div>
        }
      />
    </div>
  );
}
