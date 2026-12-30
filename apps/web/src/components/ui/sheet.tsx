"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-overlay duration-200 supports-backdrop-filter:backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

/** How far down a bottom sheet must be dragged to close, as in the app's kit Sheet. */
export const SWIPE_CLOSE_PX = 80

/**
 * Whether a finger on `target` may drag the sheet closed (#382). Not from a
 * text field, nor while the sheet or anything in it under the finger is
 * scrolled down: that finger is typing or scrolling. Content that doesn't fit
 * only scrolls, as in the app: there the handle and title close the sheet (#641).
 */
export function canDragSheet(target: Element, sheet: Element) {
  if (target.closest("input, textarea, select, [contenteditable]")) return false
  const body = target.closest("[data-slot=sheet-body]")
  // Heights are rounded, so equal ones can differ slightly.
  if (body && body.scrollHeight > body.clientHeight + 1) return false
  for (let el: Element | null = target; el; el = el === sheet ? null : el.parentElement) {
    if (el.scrollTop > 0) return false
  }
  return true
}

/**
 * Keeps a sheet in the part of the screen above the phone's keyboard, which
 * covers the page without resizing it, and the focused field in view (#641).
 * `overlay` fills the page's area, which a page wider than the screen makes
 * larger than what is visible, also while the sheet is open.
 */
function fitInView(sheet: HTMLDivElement | null, overlay: HTMLDivElement | null) {
  const view = window.visualViewport
  if (!sheet || !view || sheet.dataset.side === "top") return
  let height = view.height
  const fit = () => {
    // Zooming in also shrinks the view, but covers nothing.
    const covered = view.scale < 1.01 && window.innerHeight - view.height > 1
    const bottom = Math.max(0, window.innerHeight - view.offsetTop - view.height)
    sheet.style.bottom = covered ? `${bottom}px` : ""
    if (sheet.dataset.side === "bottom") {
      sheet.style.maxHeight = covered ? `calc(${view.height}px - var(--spacing) * 4)` : ""
    } else {
      sheet.style.top = covered ? `${view.offsetTop}px` : ""
      sheet.style.height = covered ? "auto" : ""
    }
    // Only when the keyboard opens or closes, so it never fights someone's scrolling.
    if (view.height !== height && sheet.contains(document.activeElement)) {
      document.activeElement?.scrollIntoView({ block: "nearest" })
    }
    height = view.height
  }
  fit()
  view.addEventListener("resize", fit)
  view.addEventListener("scroll", fit)
  // No event says that the page's area has changed.
  const page = new ResizeObserver(fit)
  if (overlay) page.observe(overlay)
  return () => {
    page.disconnect()
    view.removeEventListener("resize", fit)
    view.removeEventListener("scroll", fit)
  }
}

/** A panel from an edge of the screen. What follows its `SheetHeader` goes in a `SheetBody`, which scrolls. */
function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  style,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
}) {
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const fitRef = React.useCallback((sheet: HTMLDivElement | null) => fitInView(sheet, overlayRef.current), [])
  // Drag a bottom sheet down to close it (#305); a short drag springs back.
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const dragStart = React.useRef<number | null>(null)
  const [drag, setDrag] = React.useState(0)
  const stopDrag = () => {
    dragStart.current = null
    setDrag(0)
  }
  const swipeHandlers =
    side === "bottom"
      ? {
          onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => {
            dragStart.current = canDragSheet(e.target as Element, e.currentTarget) ? e.touches[0].clientY : null
          },
          onTouchMove: (e: React.TouchEvent<HTMLDivElement>) => {
            if (dragStart.current === null) return
            // Once this touch has scrolled the content, closing takes a new swipe.
            if (canDragSheet(e.target as Element, e.currentTarget)) setDrag(Math.max(0, e.touches[0].clientY - dragStart.current))
            else stopDrag()
          },
          onTouchEnd: () => {
            if (drag > SWIPE_CLOSE_PX) closeRef.current?.click()
            stopDrag()
          },
          onTouchCancel: stopDrag,
        }
      : {}
  return (
    <SheetPortal>
      <SheetOverlay ref={overlayRef} />
      <SheetPrimitive.Content
        ref={fitRef}
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col gap-4 border-line bg-surface text-[15px] text-fg shadow-float transition duration-300 ease-out-soft data-[side=bottom]:left-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:max-h-[88dvh] data-[side=bottom]:rounded-t-sheet data-[side=bottom]:border-t data-[side=bottom]:pb-safe data-[side=left]:rounded-e-sheet data-[side=right]:rounded-s-sheet data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-[85%] data-[side=left]:border-e data-[side=right]:inset-y-0 data-[side=right]:h-full data-[side=right]:w-[85%] data-[side=right]:border-s data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-[side=bottom]:data-open:slide-in-from-bottom-10 data-[side=left]:data-open:slide-in-from-left-10 data-[side=right]:data-open:slide-in-from-right-10 data-[side=top]:data-open:slide-in-from-top-10 data-closed:animate-out data-closed:fade-out-0 data-[side=bottom]:data-closed:slide-out-to-bottom-10 data-[side=left]:data-closed:slide-out-to-left-10 data-[side=right]:data-closed:slide-out-to-right-10 data-[side=top]:data-closed:slide-out-to-top-10",
          // A page wider than the phone, as with large text, doesn't push it off the screen.
          "data-[side=bottom]:right-[max(0px,100%-100vw)] data-[side=right]:right-[max(0px,100%-100vw)]",
          // A long title stays clear of the X.
          showCloseButton && "*:data-[slot=sheet-header]:pe-14",
          className
        )}
        style={drag ? { ...style, transform: `translateY(${drag}px)`, transition: "none" } : style}
        {...swipeHandlers}
        {...props}
      >
        {side === "bottom" && (
          <>
            <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-line-strong" />
            <SheetPrimitive.Close ref={closeRef} tabIndex={-1} aria-hidden className="hidden" />
          </>
        )}
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close data-slot="sheet-close" asChild>
            <Button
              variant="ghost"
              className="absolute top-3 end-3"
              size="icon-sm"
            >
              <XIcon
              />
              <span className="sr-only">Close</span>
            </Button>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex shrink-0 flex-col gap-0.5 px-4 pt-4 pb-2 wrap-anywhere", className)}
      {...props}
    />
  )
}

/**
 * Everything below the title. It scrolls when it doesn't fit, while the
 * handle, the title and the X stay in place (#641).
 */
function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-body"
      // Starts right under the header, so the content scrolls up to it.
      className={cn(
        "-mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-6 *:shrink-0",
        className
      )}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 pt-2", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-display text-lg font-semibold tracking-tight text-fg",
        className
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-fg-muted", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetBody,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
