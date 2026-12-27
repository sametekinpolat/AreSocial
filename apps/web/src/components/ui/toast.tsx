"use client"

import * as React from "react"
import { Toast as ToastPrimitive } from "radix-ui"
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react"

import { asksForReload, reloadPage } from "@/lib/outdated-tab"
import { cn } from "@/lib/utils"
import { softTone } from "./tones"

/*
 * Toasts: short, self-dismissing confirmations for things that happen away
 * from a form ("Joined c/runners", "Link copied", a vote that failed).
 * Form validation errors stay inline next to their fields.
 *
 *   toast.success("Saved")
 *   toast.error(result.error)
 *   toast({ title: "Post deleted", action: { label: "Undo", onClick } })
 */

type ToastTone = "success" | "danger" | "info"

type ToastOptions = {
  description?: string
  /** ms on screen; errors stay longer by default. */
  duration?: number
  action?: { label: string; onClick: () => void }
}

type ToastItem = ToastOptions & { id: number; title: string; tone: ToastTone; open: boolean }

/** An outdated tab (#460): the message stays until it is dismissed, with a Reload button. */
const RELOAD: ToastOptions = { duration: Infinity, action: { label: "Reload", onClick: reloadPage } }

const MAX_VISIBLE = 3
const DURATION: Record<ToastTone, number> = { success: 3500, info: 4000, danger: 6000 }
const ICON = { success: CheckCircle2, danger: AlertCircle, info: Info }
const TONE = { success: "success", danger: "danger", info: "tint" } as const

// ── Store ─────────────────────────────────────────────────────────────────────

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const EMPTY: ToastItem[] = []

function emit() {
  for (const l of listeners) l()
}

function push(title: string, tone: ToastTone, opts: ToastOptions = {}) {
  const id = nextId++
  // Same message twice in a row (double tap) → replace, don't stack.
  const rest = items.filter((t) => !(t.open && t.title === title && t.tone === tone))
  items = [...rest.slice(-(MAX_VISIBLE - 1)), { id, title, tone, open: true, ...(asksForReload(title) && RELOAD), ...opts }]
  emit()
  return id
}

function close(id: number) {
  items = items.map((t) => (t.id === id ? { ...t, open: false } : t))
  emit()
  // Leave time for the exit animation before unmounting.
  setTimeout(() => {
    items = items.filter((t) => t.id !== id)
    emit()
  }, 250)
}

const toast = Object.assign((opts: ToastOptions & { title: string; tone?: ToastTone }) => push(opts.title, opts.tone ?? "info", opts), {
  success: (title: string, opts?: ToastOptions) => push(title, "success", opts),
  error: (title: string, opts?: ToastOptions) => push(title, "danger", opts),
  info: (title: string, opts?: ToastOptions) => push(title, "info", opts),
  dismiss: close,
  /** Shows `result.error` or `success` — the shape our server actions return. */
  fromResult(result: { error?: string; success?: string | boolean } | null | undefined, success?: string) {
    if (result?.error) return push(result.error, "danger")
    const text = typeof result?.success === "string" ? result.success : success
    return text ? push(text, "success") : undefined
  },
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ── View ──────────────────────────────────────────────────────────────────────

/** Mount once, near the root. Sits above the mobile tab bar. */
function Toaster() {
  const list = React.useSyncExternalStore(subscribe, () => items, () => EMPTY)

  return (
    <ToastPrimitive.Provider swipeDirection="right" label="Notifications">
      {list.map((t) => {
        const Icon = ICON[t.tone]
        return (
          <ToastPrimitive.Root
            key={t.id}
            open={t.open}
            onOpenChange={(open) => !open && close(t.id)}
            duration={t.duration ?? DURATION[t.tone]}
            type={t.tone === "danger" ? "foreground" : "background"}
            className={cn(
              "group pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-card border border-line bg-surface p-3.5 pr-11 shadow-float",
              "data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-4 md:data-open:slide-in-from-right-8",
              "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
              "data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=cancel]:translate-x-0 data-[swipe=cancel]:transition-transform",
              "data-[swipe=end]:animate-out data-[swipe=end]:slide-out-to-right-full"
            )}
          >
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", softTone[TONE[t.tone]])}>
              <Icon className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1 self-center">
              <ToastPrimitive.Title className="text-[15px] font-semibold leading-snug">{t.title}</ToastPrimitive.Title>
              {t.description && (
                <ToastPrimitive.Description className="mt-0.5 text-sm text-fg-muted">{t.description}</ToastPrimitive.Description>
              )}
            </div>
            {t.action && (
              <ToastPrimitive.Action
                altText={t.action.label}
                onClick={t.action.onClick}
                className="self-center rounded-chip bg-tint-soft px-3 py-1.5 text-sm font-semibold text-tint-text transition-colors hover:bg-tint hover:text-tint-fg"
              >
                {t.action.label}
              </ToastPrimitive.Action>
            )}
            <ToastPrimitive.Close
              aria-label="Dismiss"
              className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-4" />
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        )
      })}
      <ToastPrimitive.Viewport
        className={cn(
          "fixed inset-x-0 z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-3 outline-none",
          // phones: above the bottom tab bar; desktop: bottom-right corner
          "bottom-[calc(5.25rem+var(--safe-bottom))] md:inset-x-auto md:bottom-6 md:right-6 md:max-w-sm md:px-0"
        )}
      />
    </ToastPrimitive.Provider>
  )
}

export { toast, Toaster }
