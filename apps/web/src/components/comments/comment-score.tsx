"use client";

import { ArrowBigUp } from "lucide-react";
import { useSession } from "next-auth/react";
import type { Dated } from "@/lib/dated";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { newest, useChange } from "@/lib/viewer-changes";

/** A comment's score where it can't be voted on (Saved, search, profiles), with your own later vote (#379). */
export function useCommentScore({ id, score, asOf }: { id: string; score: number } & Dated) {
  const vote = useChange(useSession().data?.user?.id ?? null, "vote", id);
  return newest(score, asOf, vote && { value: vote.value.up - vote.value.down, at: vote.at });
}

/** The arrow and the score under a comment in a list. */
export function CommentScore({ comment }: { comment: { id: string; score: number } & Dated }) {
  const score = useCommentScore(comment);
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-semibold", score < 0 && "text-danger")}>
      <ArrowBigUp className="size-4" /> {formatCount(score)}
    </span>
  );
}
