import { MutationCache, QueryClient } from "@tanstack/react-query";
import { SessionChangedError } from "@aresocial/shared/client";

/** The app's one query cache. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        // Started by an account that has signed out (#372): its error handler
        // would put that account's data back into the cache. This one runs first.
        if (error instanceof SessionChangedError) mutation.setOptions({ ...mutation.options, onError: undefined });
      },
    }),
  });
}
