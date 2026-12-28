"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { placeFocusMenu, type FocusPlacement } from "@aresocial/shared/focus-menu";
import { cn } from "@/lib/utils";

/** Between the item and its menu, and between either and the edge of the screen. */
const GAP = 8;

/**
 * The menu of something held down on a touch screen (#461), like the app's:
 * `item`, a copy of what was held, stays sharp in its place while the rest
 * blurs, with the actions above or below it. It closes on a tap outside, on
 * Escape, and with a Close button for screen readers and keyboards (#364).
 * Mount it only while it's open.
 */
export function FocusMenu({
  onClose,
  onCloseAutoFocus,
  label,
  anchor,
  item,
  align,
  children,
}: {
  onClose: () => void;
  /** Where focus goes after closing: there is no trigger to go back to. */
  onCloseAutoFocus: (event: Event) => void;
  /** For screen readers. */
  label: string;
  /** What was held; its copy follows it when it changes size. */
  anchor: React.RefObject<HTMLElement | null>;
  item: React.ReactNode;
  /** The side of the item the menu lines up with. */
  align: "start" | "end";
  /** <FocusMenuItem>s. */
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay duration-200 animate-in fade-in-0 supports-backdrop-filter:backdrop-blur-sm" />
        <DialogPrimitive.Content aria-describedby={undefined} className="contents" onCloseAutoFocus={onCloseAutoFocus}>
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          <Placed anchor={anchor} item={item} align={align}>
            {children}
            <DialogPrimitive.Close asChild>
              <FocusMenuItem className="not-focus-visible:sr-only">
                <X /> Close
              </FocusMenuItem>
            </DialogPrimitive.Close>
          </Placed>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Placed({
  anchor,
  item,
  align,
  children,
}: Pick<React.ComponentProps<typeof FocusMenu>, "anchor" | "item" | "align" | "children">) {
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<(FocusPlacement & { left: number; right: number; width: number }) | null>(null);

  // Again when the item or the actions change, or the keyboard closes.
  useLayoutEffect(() => {
    const held = anchor.current;
    if (!held) return;
    const update = () => {
      const rect = held.getBoundingClientRect();
      // The part above the keyboard.
      const view = window.visualViewport;
      const top = view?.offsetTop ?? 0;
      setPlace({
        ...placeFocusMenu({
          item: { top: rect.top, height: rect.height },
          menuHeight: menu.current?.offsetHeight ?? 0,
          gap: GAP,
          top: top + GAP,
          bottom: top + (view?.height ?? window.innerHeight) - GAP,
        }),
        left: rect.left,
        right: document.documentElement.clientWidth - rect.right,
        width: rect.width,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(held);
    if (menu.current) observer.observe(menu.current);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [anchor]);

  return (
    <>
      <div
        data-slot="focus-menu-item-copy"
        className={cn("pointer-events-none fixed z-50 overflow-hidden", !place && "invisible")}
        style={{ top: place?.itemTop, left: place?.left, width: place?.width, maxHeight: place?.itemHeight }}
      >
        {item}
      </div>
      <div
        ref={menu}
        data-slot="focus-menu"
        className={cn(
          "fixed z-50 min-w-44 rounded-[1.1rem] border border-line bg-surface p-1.5 text-fg shadow-float",
          !place && "opacity-0"
        )}
        style={{
          top: place?.menuTop,
          ...(align === "end"
            ? { right: Math.max(GAP, place?.right ?? 0) }
            : { left: Math.max(GAP, place?.left ?? 0) }),
        }}
      >
        {children}
      </div>
    </>
  );
}

/** A row of a <FocusMenu>, looking like a dropdown menu's. */
export function FocusMenuItem({
  variant = "default",
  className,
  ...props
}: React.ComponentProps<"button"> & { variant?: "default" | "destructive" }) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-11 w-full cursor-pointer select-none items-center gap-2.5 rounded-[0.8rem] px-3 text-left text-[15px] font-medium outline-hidden focus-visible:bg-tint-soft active:bg-tint-soft [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-muted",
        variant === "destructive" && "text-danger focus-visible:bg-danger-soft active:bg-danger-soft",
        className
      )}
      {...props}
    />
  );
}
