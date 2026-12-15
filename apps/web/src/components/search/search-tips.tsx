"use client";

import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** The operators of #126, as shown in "Search tips". */
const TIPS: { syntax: string; meaning: string }[] = [
  { syntax: "in:name", meaning: "only this community (also c:name)" },
  { syntax: "by:username", meaning: "only posts and comments by this person (also u:username)" },
  { syntax: '"exact phrase"', meaning: "these words together, in this order" },
  { syntax: "-word", meaning: "leave out results with this word" },
  { syntax: "type:comments", meaning: "posts, comments, communities or people, like the tabs" },
  { syntax: "time:week", meaning: "only recent posts and comments: day, week, month or year" },
];

/** A small "Search tips" popover on the search page. */
export function SearchTips() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="shrink-0 text-fg-muted">
          <Lightbulb /> Search tips
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3 text-sm">
        <p className="font-semibold">Search tips</p>
        <dl className="space-y-2">
          {TIPS.map((tip) => (
            <div key={tip.syntax}>
              <dt>
                <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-xs">{tip.syntax}</code>
              </dt>
              <dd className="mt-0.5 text-fg-muted">{tip.meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="text-fg-muted">
          Mix them with words:
          <code className="mt-1 block font-mono text-xs">in:chess opening -gambit time:month</code>
        </p>
      </PopoverContent>
    </Popover>
  );
}
