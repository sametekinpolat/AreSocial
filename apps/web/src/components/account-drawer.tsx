"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Ban, Bookmark, LogOut, Settings, Shield } from "lucide-react";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { LegalLinks } from "@/components/legal/legal-links";
import { SourceCredit } from "@/components/legal/source-credit";
import { Avatar } from "@/components/ui/avatar";
import { MenuItem } from "@/components/ui/menu-item";
import { ThemeSwitch } from "@/components/ui/mode-toggle";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { UserBadge } from "@/components/ui/user-badge";
import { signOutOrToast } from "@/lib/sign-out";

/**
 * The account drawer behind the avatar tab on phones (#305), as the app's:
 * your profile, the account pages, the theme, Sign out, then the policies and the source.
 * Delete account is only in Settings.
 */
export function AccountDrawer({
  open,
  onOpenChange,
  badge,
  isGlobalModerator = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Your staff title, shown next to your name. */
  badge?: BadgeDisplay | null;
  /** Shows "Mod tools" (#603). */
  isGlobalModerator?: boolean;
}) {
  const { data: session } = useSession();
  const user = session?.user;
  if (!user) return null;
  const handle = `u/${user.username ?? ""}`;
  const name = user.name || handle;
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" showCloseButton={false} aria-describedby={undefined} className="gap-4 px-5 pb-5">
        <SheetTitle className="sr-only">Your account</SheetTitle>
        <div className="flex flex-col gap-4 overflow-y-auto">
          <Link
            href={user.username ? `/u/${user.username}` : "/settings/profile"}
            onClick={close}
            aria-label={`${name}, view your profile`}
            className="flex items-center gap-3 rounded-control p-1 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Avatar name={user.username || name} src={user.image} size="md" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-display text-lg font-semibold tracking-tight">{name}</span>
                {badge && <UserBadge badge={badge} />}
              </span>
              <span className="block truncate text-sm text-fg-muted">{handle}</span>
            </span>
          </Link>

          <nav aria-label="Account" className="flex flex-col">
            <MenuItem icon={Bookmark} asChild>
              <Link href="/saved" onClick={close}>
                Saved
              </Link>
            </MenuItem>
            {isGlobalModerator && (
              <MenuItem icon={Shield} asChild>
                <Link href="/moderation" onClick={close}>
                  Mod tools
                </Link>
              </MenuItem>
            )}
            <MenuItem icon={Settings} asChild>
              <Link href="/settings" onClick={close}>
                Settings
              </Link>
            </MenuItem>
            <MenuItem icon={Ban} asChild>
              <Link href="/settings/privacy" onClick={close}>
                Blocked people
              </Link>
            </MenuItem>
          </nav>

          <ThemeSwitch />

          <MenuItem icon={LogOut} onClick={signOutOrToast}>
            Sign out
          </MenuItem>

          <LegalLinks className="justify-center border-t border-line pt-4" />
          <SourceCredit className="justify-center text-center" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
