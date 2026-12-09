"use client";

import { useEffect, useState } from "react";

/**
 * Two-tap confirm for destructive buttons: the first tap arms a key, a
 * second tap within `timeout` ms confirms it.
 */
export function useConfirm(timeout = 3000) {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(null), timeout);
    return () => clearTimeout(id);
  }, [armed, timeout]);
  return {
    isArmed: (key: string) => armed === key,
    /** Returns true when the action should run now. */
    confirm: (key: string) => {
      if (armed === key) {
        setArmed(null);
        return true;
      }
      setArmed(key);
      return false;
    },
  };
}
