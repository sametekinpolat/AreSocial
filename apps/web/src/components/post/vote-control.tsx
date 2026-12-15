"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/format";
import { toast } from "@/components/ui/toast";

import { applyVote, targetVote, type VoteResult, type VoteValue } from "@/lib/votes";

export type { VoteResult, VoteValue };

/**
 * Optimistic vote state shared by every votable thing (posts, comments), #201.
 *
 * - Each click sends the **target** vote (1, -1 or 0 for none), never
 *   "toggle", so a slow or repeated request can't flip the server to the
 *   opposite of what the screen shows.
 * - The server's answer (counts and vote as stored) replaces the guess,
 *   but only for the latest click: an older answer arriving late is ignored.
 * - On failure the state goes back to what it was before that click.
 * - New props (fresh page data) replace the state when no vote is in flight.
 */
export function useOptimisticVote({
  upvotes,
  downvotes,
  myVote,
  send,
}: {
  upvotes: number;
  downvotes: number;
  myVote: VoteValue | null;
  send: (value: VoteValue | 0) => Promise<{ error?: string } | VoteResult>;
}) {
  const [state, setState] = useState({ up: upvotes, down: downvotes, mine: myVote });
  const [synced, setSynced] = useState({ upvotes, downvotes, myVote });
  const [isPending, startTransition] = useTransition();
  const latest = useRef(0);

  // Fresh data from the server (navigation, refresh): take it unless a vote is on its way.
  if (synced.upvotes !== upvotes || synced.downvotes !== downvotes || synced.myVote !== myVote) {
    setSynced({ upvotes, downvotes, myVote });
    if (!isPending) setState({ up: upvotes, down: downvotes, mine: myVote });
  }

  function vote(pressed: VoteValue) {
    const prev = state;
    const target = targetVote(prev.mine, pressed);
    setState(applyVote(prev, target));
    const id = ++latest.current;
    startTransition(async () => {
      const result = await send(target).catch(() => ({ error: "Couldn't save your vote. Please try again." }));
      if (id !== latest.current) return; // a newer click owns the state now
      if ("error" in result && result.error) {
        setState(prev);
        toast.error(result.error);
        return;
      }
      if ("upvotes" in result) setState({ up: result.upvotes, down: result.downvotes, mine: result.myVote });
    });
  }

  return { score: state.up - state.down, myVote: state.mine, vote, isPending };
}

/**
 * Pill vote control: ▲ score ▼. Up glows coral, down glows iris, and the
 * arrow "pops" when pressed.
 */
export function VoteControl({
  score,
  myVote,
  onVote,
  disabled,
  orientation = "horizontal",
  size = "md",
  className,
}: {
  score: number;
  myVote: VoteValue | null;
  onVote: (value: VoteValue) => void;
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  size?: "sm" | "md";
  className?: string;
}) {
  const [popKey, setPopKey] = useState<{ v: VoteValue; n: number } | null>(null);

  const press = (v: VoteValue) => {
    setPopKey((p) => ({ v, n: (p?.n ?? 0) + 1 }));
    onVote(v);
  };

  const btn = size === "sm" ? "size-8" : "size-10";
  const icon = size === "sm" ? "size-[18px]" : "size-[22px]";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-chip transition-colors duration-200",
        orientation === "vertical" ? "flex-col" : "flex-row",
        myVote === 1 && "bg-[color-mix(in_oklab,var(--up)_16%,var(--surface))]",
        myVote === -1 && "bg-[color-mix(in_oklab,var(--down)_14%,var(--surface))]",
        myVote === null && "bg-surface-2",
        className
      )}
    >
      <button
        type="button"
        onClick={() => press(1)}
        disabled={disabled}
        aria-label="Upvote"
        aria-pressed={myVote === 1}
        className={cn(
          "flex items-center justify-center rounded-full transition-colors disabled:opacity-40",
          btn,
          myVote === 1 ? "text-up" : "text-fg-muted hover:bg-[color-mix(in_oklab,var(--up)_14%,transparent)] hover:text-up"
        )}
      >
        <ArrowBigUp
          key={popKey?.v === 1 ? popKey.n : "up"}
          className={cn(icon, popKey?.v === 1 && "animate-vote-pop")}
          fill={myVote === 1 ? "currentColor" : "none"}
        />
      </button>
      <span
        aria-live="polite"
        className={cn(
          "min-w-[2ch] text-center font-display text-sm font-bold tabular-nums",
          myVote === 1 && "text-[color-mix(in_oklab,var(--up)_70%,var(--fg))]",
          myVote === -1 && "text-[color-mix(in_oklab,var(--down)_75%,var(--fg))]",
          myVote === null && "text-fg"
        )}
      >
        {formatCount(score)}
      </span>
      <button
        type="button"
        onClick={() => press(-1)}
        disabled={disabled}
        aria-label="Downvote"
        aria-pressed={myVote === -1}
        className={cn(
          "flex items-center justify-center rounded-full transition-colors disabled:opacity-40",
          btn,
          myVote === -1 ? "text-down" : "text-fg-muted hover:bg-[color-mix(in_oklab,var(--down)_14%,transparent)] hover:text-down"
        )}
      >
        <ArrowBigDown
          key={popKey?.v === -1 ? popKey.n : "down"}
          className={cn(icon, popKey?.v === -1 && "animate-vote-pop")}
          fill={myVote === -1 ? "currentColor" : "none"}
        />
      </button>
    </div>
  );
}
