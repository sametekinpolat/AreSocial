import { useCallback, useState, type SetStateAction } from "react";
import type { ActionMessage } from "@/components/ui/inline-alert";
import { toast } from "@/components/ui/toast";
import { useMountedRef } from "@/hooks/use-mounted-ref";

/**
 * The error of a form that sends something, used like `useState` (#674). While
 * the form is on the page it shows the error itself. When someone has left or
 * closed it before the answer, a toast says so, starting with `failed`, e.g.
 * "Your report wasn't sent."
 *
 * Not for loading a list or a search: nobody misses those after leaving.
 */
export const useFormError = (failed: string) => useShown<string | null>(failed, itself);

/** The same for forms that also show a success message. */
export const useFormMessage = (failed: string) =>
  useShown<ActionMessage>(failed, messageError);

const messageError = (message: ActionMessage) => (message?.type === "error" ? message.text : null);
const itself = (error: string | null) => error;

function useShown<T>(failed: string, errorOf: (value: T | null) => string | null) {
  const [shown, setShown] = useState<T | null>(null);
  const mounted = useMountedRef();
  const show = useCallback(
    (next: SetStateAction<T | null>) => {
      // An update from the shown value is about the form itself, so it never needs a toast.
      const error = next instanceof Function ? null : errorOf(next);
      if (error && !mounted.current) toast.error(`${failed} ${error}`);
      setShown(next);
    },
    [failed, errorOf, mounted]
  );
  return [shown, show] as const;
}
