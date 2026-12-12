import * as React from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"

/**
 * Standard page title block: optional back link, leading visual, eyebrow,
 * title, description, badges and actions.
 */
function PageHeader({
  title,
  eyebrow,
  description,
  leading,
  badges,
  actions,
  back,
  className,
}: {
  title: React.ReactNode
  eyebrow?: React.ReactNode
  description?: React.ReactNode
  leading?: React.ReactNode
  badges?: React.ReactNode
  actions?: React.ReactNode
  back?: { href: string; label: string }
  className?: string
}) {
  return (
    <header className={cn("mb-5 space-y-3", className)}>
      {back && (
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-fg-muted">
          <Link href={back.href}>
            <ArrowLeft />
            {back.label}
          </Link>
        </Button>
      )}
      <div className="flex items-center gap-3">
        {leading}
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="truncate text-sm font-semibold text-tint-text">{eyebrow}</p>}
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
          {badges && <div className="mt-1.5 flex flex-wrap gap-1.5">{badges}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

export { PageHeader }
