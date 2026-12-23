import { Button } from "./button"
import { InlineAlert } from "./inline-alert"

/** An error in place of something that didn't load, with a "Try again" button. */
export function RetryAlert({ children, onRetry }: { children: React.ReactNode; onRetry: () => void }) {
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
