"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { loginHref } from "@/lib/auth-redirect";
import { Dialog as DialogPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo";

/**
 * "Join the conversation" prompt for logged-out visitors who try to vote,
 * RSVP or post. Bottom sheet on phones, centred dialog on larger screens.
 */
export function AuthPrompt({
  open,
  onOpenChange,
  title = "Join the conversation",
  description = "Log in or create an account to vote, comment and join events.",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
}) {
  const pathname = usePathname();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-sm data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-0 z-50 rounded-t-sheet border border-line bg-surface p-6 pb-[calc(1.5rem+var(--safe-bottom))] shadow-float duration-300 data-open:animate-in data-open:slide-in-from-bottom-10 data-closed:animate-out data-closed:slide-out-to-bottom-10 sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-sheet sm:pb-6 sm:data-open:zoom-in-95 sm:data-open:slide-in-from-bottom-0"
        >
          <div aria-hidden className="mx-auto -mt-2 mb-4 h-1.5 w-11 rounded-full bg-line-strong sm:hidden" />
          <DialogPrimitive.Close asChild>
            <Button variant="ghost" size="icon-sm" className="absolute right-3 top-3" aria-label="Close">
              <X className="size-5" />
            </Button>
          </DialogPrimitive.Close>
          <LogoMark className="size-12" />
          <DialogPrimitive.Title className="mt-4 font-display text-2xl font-bold tracking-tight">
            {title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1.5 text-[15px] text-fg-muted">
            {description}
          </DialogPrimitive.Description>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button asChild className="flex-1">
              <Link href={loginHref(pathname)}>Log in</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
