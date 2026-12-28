import { Button } from "./button"

/** "Show older" under a list that loads its next batch on request. */
export function LoadMore({ show, pending, onClick }: { show: boolean; pending: boolean; onClick: () => void }) {
  if (!show) return null
  return (
    <div className="flex justify-center pt-1">
      <Button variant="ghost" size="sm" disabled={pending} onClick={onClick}>
        {pending ? "Loading…" : "Show older"}
      </Button>
    </div>
  )
}
