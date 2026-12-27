import { asksForReload } from "@/lib/outdated-tab"
import { Button } from "./button"
import { InlineAlert } from "./inline-alert"

/**
 * An error in place of something that didn't load, with a "Try again" button,
 * or Reload when the tab is outdated and trying again can't help (#460).
 */
export function RetryAlert({ children, onRetry }: { children: React.ReactNode; onRetry: () => void }) {
  if (asksForReload(children)) return <InlineAlert tone="danger">{children}</InlineAlert>
  return (
    <InlineAlert tone="danger" className="items-center">
      <span className="flex flex-wrap items-center justify-between gap-2">
        {children}
        <Button type="button" variant="ghost" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </span>
    </InlineAlert>
  )
}
