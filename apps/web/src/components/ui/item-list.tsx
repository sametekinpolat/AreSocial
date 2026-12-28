import * as React from "react"

import { cn } from "@/lib/utils"

/** Card with divided rows. Children should be `Item`s. */
function ItemList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn("divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card", className)}
      {...props}
    />
  )
}

/**
 * One row: leading visual, content, actions and an optional footer.
 * Actions drop below the content on small screens.
 */
function Item({
  leading,
  children,
  actions,
  footer,
  muted,
  className,
}: {
  leading?: React.ReactNode
  children: React.ReactNode
  actions?: React.ReactNode
  footer?: React.ReactNode
  /** Grey background for a removed or archived row; its text stays readable, so label it too. */
  muted?: boolean
  className?: string
}) {
  return (
    <li className={cn("p-4", muted && "bg-surface-2", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 gap-3">
          {leading}
          <div className="min-w-0 flex-1">{children}</div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{actions}</div>}
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </li>
  )
}

/** Small "by X · date" line; separate parts with `MetaDot`. */
function ItemMeta({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-fg-subtle", className)} {...props} />
  )
}

function MetaDot() {
  return <span aria-hidden>·</span>
}

/** Quoted user-written text (reasons, excerpts). */
function Quote({ className, ...props }: React.ComponentProps<"blockquote">) {
  return (
    <blockquote
      className={cn("mt-2 border-l-[3px] border-tint-line pl-3 text-sm italic text-fg-muted", className)}
      {...props}
    />
  )
}

export { ItemList, Item, ItemMeta, MetaDot, Quote }
