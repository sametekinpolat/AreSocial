import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/ui";

export type SheetError = ReturnType<typeof useSheetError>;

/**
 * Where the error of a sheet's request goes (#491). In the sheet, above its
 * button, until the next try: pass `message` to the form. As a toast when the
 * sheet closed before the answer, or closes by itself while showing it, e.g.
 * because someone else was first. Give it to the hook that runs the request,
 * and call `clear` when the person closes the sheet.
 */
export function useSheetError(open: boolean) {
  const toast = useToast();
  const [message, setMessage] = useState<string | null>(null);
  const latest = useRef<string | null>(null);
  /** Which opening of the sheet is showing; 0 while it's closed. */
  const showing = useRef(0);
  const openings = useRef(0);

  const set = useCallback((next: string | null) => {
    latest.current = next;
    setMessage(next);
  }, []);
  const clear = useCallback(() => set(null), [set]);

  useEffect(() => {
    if (!open) return;
    showing.current = ++openings.current;
    return () => {
      showing.current = 0;
      if (latest.current) toast(latest.current, "danger");
      set(null);
    };
  }, [open, set, toast]);

  /** At the start of a try. Returns what reports its failure. */
  const start = useCallback(() => {
    clear();
    const opening = showing.current;
    return (error: string) => (opening && opening === showing.current ? set(error) : toast(error, "danger"));
  }, [clear, set, toast]);

  return useMemo(() => ({ message, clear, start }), [message, clear, start]);
}
