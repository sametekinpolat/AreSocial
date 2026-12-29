import { useCallback, useState, useTransition } from "react";

/** Something to do together with the page the server sends back, e.g. closing a form when its row changes. */
type WithNewPage = () => void;

/**
 * Sends something to the server and tells whether it's still on its way (#368).
 *
 * Not an async transition: while one waits for the server, React holds back
 * every other transition, and Next.js opens pages in one. Back and links would
 * do nothing until the answer is there.
 *
 * `isPending` lasts until everything sent from here is answered, and until the
 * page shows what changed when the action or a `router.refresh()` at the end
 * of `work` loads it again. `work` can return a function to run at that moment.
 */
export function useSend() {
  const [sending, setSending] = useState(0);
  // Both callbacks below return nothing, so these transitions never wait for
  // the server themselves. React shows one transition's updates together, also
  // with Next's update of the page, which starts inside it.
  const [isShowing, startShowing] = useTransition();
  const send = useCallback((work: () => Promise<void | WithNewPage>) => {
    setSending((n) => n + 1);
    startShowing(() => {
      work().then(
        (withNewPage) =>
          startShowing(() => {
            setSending((n) => n - 1);
            withNewPage?.();
          }),
        // Thrown while rendering, so redirects and the error page work like in a transition.
        (error: unknown) =>
          setSending(() => {
            throw error;
          })
      );
    });
  }, []);
  return [sending > 0 || isShowing, send] as const;
}
