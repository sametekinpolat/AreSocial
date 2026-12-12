"use client";

import { useState, useTransition } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount } from "@/lib/format";
import { toast } from "@/components/ui/toast";

export type VoteValue = 1 | -1;

/**
 * Optimistic vote state shared by every votable thing (posts, comments).
 * `send` must resolve to `{ error }` on failure; state then rolls back.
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
  send: (value: VoteValue) => Promise<{ error?: string } | undefined | void>;
}) {
  const [state, setState] = useState({ up: upvotes, down: downvotes, mine: myVote });
  const [isPending, startTransition] = useTransition();

  function vote(value: VoteValue) {
    const prev = state;
    let { up, down } = prev;
    let mine: VoteValue | null = value;

    if (prev.mine === value) {
      mine = null;
      if (value === 1) up -= 1;
      else down -= 1;
    } else {
      if (prev.mine === 1) up -= 1;
      if (prev.mine === -1) down -= 1;
      if (value === 1) up += 1;
      else down += 1;
    }

    setState({ up, down, mine });
    startTransition(async () => {
      const result = await send(value);
      if (result && result.error) {
        setState(prev);
        toast.error(result.error);
      }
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
