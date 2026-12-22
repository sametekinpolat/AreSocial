"use client";

import type { usePostComposer } from "@/hooks/use-post-composer";
import { FlairPicker } from "@/components/flairs/flair-picker";

/** The flair row of a "create post" composer (#320); nothing when the community has no flairs. */
export function ComposerFlairPicker({ composer }: { composer: ReturnType<typeof usePostComposer> }) {
  const { choice, value, set } = composer.flair;
  if (!choice || choice.flairs.length === 0) return null;
  return <FlairPicker flairs={choice.flairs} required={choice.required} value={value} onChange={set} disabled={composer.isPending} />;
}
