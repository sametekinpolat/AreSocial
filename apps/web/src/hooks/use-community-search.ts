"use client";

import { useEffect, useState } from "react";
import type { CommunitySearchResults } from "@aresocial/shared/api";
import { NETWORK_MESSAGE, UNEXPECTED_MESSAGE } from "@aresocial/shared/request-errors";
import { canSuggest, normalizeQuery } from "@/lib/search/suggest";

/** Wait this long after the last keystroke before asking, like the quick search. */
const SEARCH_DELAY_MS = 250;

type Answer = { q: string; attempt: number } & ({ data: CommunitySearchResults } | { error: string });

export type CommunitySearch =
  | { status: "idle" }
  /** `data` is the last answer, kept in view meanwhile. */
  | { status: "loading"; data: CommunitySearchResults | null }
  | { status: "error"; error: string }
  | { status: "done"; data: CommunitySearchResults };

/**
 * Searches every community for what is typed (#421), after a pause; a newer
 * query cancels the older request. The query is kept in the address as `?q=`,
 * so going Back to the page finds it again.
 */
export function useCommunitySearch(raw: string) {
  const q = normalizeQuery(raw);
  const active = canSuggest(q);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const url = new URL(window.location.href);
      if (q) url.searchParams.set("q", q);
      else url.searchParams.delete("q");
      if (url.href !== window.location.href) window.history.replaceState(null, "", url);

      if (!active) return;
      const answered = (result: { data: CommunitySearchResults } | { error: string }) => {
        if (!controller.signal.aborted) setAnswer({ q, attempt, ...result });
      };
      try {
        const res = await fetch(`/api/communities/search?${new URLSearchParams({ q })}`, {
          signal: controller.signal,
          headers: { accept: "application/json" },
        });
        const body = await res.json().catch(() => null);
        answered(res.ok && body ? { data: body } : { error: body?.error ?? UNEXPECTED_MESSAGE });
      } catch {
        answered({ error: NETWORK_MESSAGE });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, active, attempt]);

  const data = answer && "data" in answer ? answer.data : null;
  const search: CommunitySearch = !active
    ? { status: "idle" }
    : answer?.q !== q || answer.attempt !== attempt
      ? { status: "loading", data }
      : "error" in answer
        ? { status: "error", error: answer.error }
        : { status: "done", data: answer.data };

  return { q, search, retry: () => setAttempt((n) => n + 1) };
}
