import { useCallback, useState } from "react";

/**
 * Sends something to the server and tells whether it's still on its way (#368).
 *
 * Not `useTransition`: while an async transition waits for the server, React
 * holds back every other transition, and Next.js opens pages in one. Back and
 * links would do nothing until the answer is there.
 */
export function useSend() {
  const [isPending, setIsPending] = useState(false);
  const send = useCallback((work: () => Promise<void>) => {
    setIsPending(true);
    work().then(
      () => setIsPending(false),
      // Thrown while rendering, so redirects and the error page work like in a transition.
      (error: unknown) =>
        setIsPending(() => {
          throw error;
        })
    );
  }, []);
  return [isPending, send] as const;
}
