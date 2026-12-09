import * as React from "react"

import { cn } from "@/lib/utils"
import { Input } from "./input"

/**
 * Text input for naming another user, with the "u/" prefix shown in front.
 * Pasting "@ada" or "u/ada" is fine; actions normalise with normalizeUsername.
 */
function HandleInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  return (
    <div className={cn("relative", className)}>
      <span
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-fg-subtle"
      >
        u/
      </span>
      <Input
        type="text"
        placeholder="username"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...props}
        className="pl-9"
      />
    </div>
  )
}

export { HandleInput }
