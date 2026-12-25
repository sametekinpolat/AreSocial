import { MutationCache, QueryClient, type InfiniteData, type Query } from "@tanstack/react-query";
import { SessionChangedError } from "@aresocial/shared/client";

/**
 * What reloads when the app comes back (#376), if it is older than the
 * `staleTime`: everything except lists with more than one page. Those would
 * ask for every page again, and move under someone reading further down.
 */
const reloadsOnReturn = ({ state }: Pick<Query, "state">) => {
  const pages = (state.data as Partial<InfiniteData<unknown>> | undefined)?.pages;
  return !Array.isArray(pages) || pages.length <= 1;
};

/** The app's one query cache. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: reloadsOnReturn } },
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        // Started by an account that has signed out (#372): its error handler
        // would put that account's data back into the cache. This one runs first.
        if (error instanceof SessionChangedError) mutation.setOptions({ ...mutation.options, onError: undefined });
      },
    }),
  });
}
