"use client";

import { useEffect, useRef } from "react";

/** Whether the component is still on the page, for an answer that arrives after it's gone. */
export function useMountedRef() {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
