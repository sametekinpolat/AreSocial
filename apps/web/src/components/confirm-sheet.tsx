"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";

/**
 * Asks before a destructive action, like the app's native confirmation
 * (#180): a title, what it means, then Cancel and the action. A bottom
 * sheet on phones, a side panel on wider screens, like the report sheet.
 */
export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  pendingLabel,
  pending = false,
  onConfirm,
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  pendingLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  /** Where focus goes after closing. */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  return (
    <Sheet open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <SheetContent side={isDesktop ? "right" : "bottom"} className="sm:max-w-sm" showCloseButton={false} onCloseAutoFocus={onCloseAutoFocus}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <SheetBody>
          <SheetDescription>{description}</SheetDescription>
          <SheetFooter className="flex-row-reverse gap-2 sm:flex-row-reverse">
            <Button variant="danger" className="flex-1" onClick={onConfirm} disabled={pending}>
              {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={() => onOpenChange(false)} disabled={pending}>
              {cancelLabel}
            </Button>
          </SheetFooter>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
