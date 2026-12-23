import * as React from "react"
import { Slot } from "radix-ui"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * A row in an options sheet, like the app's kit MenuItem; `danger` for
 * destructive actions. `asChild` renders a link instead of a button.
 */
function MenuItem({
  icon: Icon,
  danger,
  asChild,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { icon: LucideIcon; danger?: boolean; asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="menu-item"
      className={cn(
        "flex h-12 w-full items-center gap-3 rounded-control px-2 text-[15px] font-semibold outline-none transition-colors hover:bg-surface-2 focus-visible:ring-[3px] focus-visible:ring-ring active:bg-surface-2 [&_svg]:size-5 [&_svg]:shrink-0",
        danger ? "text-danger [&_svg]:text-danger" : "text-fg [&_svg]:text-fg-muted",
        className
      )}
      {...(asChild ? {} : { type: "button" as const })}
      {...props}
    >
      {asChild ? (
        <SlottedRow icon={Icon}>{children}</SlottedRow>
      ) : (
        <>
          <Icon />
          {children}
        </>
      )}
    </Comp>
  )
}

/** Puts the icon inside the slotted element (a Link), before its text. */
function SlottedRow({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  const child = React.Children.only(children) as React.ReactElement<{ children?: React.ReactNode }>
  return React.cloneElement(child, undefined, <Icon />, child.props.children)
}

export { MenuItem }
