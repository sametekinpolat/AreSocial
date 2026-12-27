"use client"

import { asksForReload, reloadPage } from "@/lib/outdated-tab"
import { Button } from "./button"

/** A Reload button after a message that asks for a reload (#460); nothing after any other. */
export function ReloadButton({ message }: { message: React.ReactNode }) {
  if (!asksForReload(message)) return null
  return (
    <Button type="button" variant="outline" size="xs" onClick={reloadPage} className="ml-2 align-middle">
      Reload
    </Button>
  )
}
