"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { LegalLinks } from "@/components/legal/legal-links";
import type { BadgeDisplay } from "@aresocial/shared/badges";
import { AccountDrawer } from "@/components/account-drawer";
import { signOutOrToast } from "@/lib/sign-out";
import { buildNavItems, type NavItem } from "@/lib/nav-items";
import {
  Bell,
  LogIn,
  MessageCircle,
  LogOut,
  Settings,
  Shield,
  Menu,
  Plus,
  Bookmark,
  User,
} from "lucide-react";
import { isPathWithin } from "@aresocial/shared/format";
import { cn } from "@/lib/utils";
import { LoginLink } from "@/components/auth/login-link";
import { preloadPostEditorProps } from "@/components/post/editor/lazy-post-editor";
import { loginHref } from "@/lib/auth-redirect";
import { COMPOSE_FALLBACK_HREF, hasComposeListener, requestCompose } from "@/lib/compose";
import { ConnectionBar, useConnectionNotice } from "@/components/connection-bar";
import { useRealtime } from "@/components/realtime-provider";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ModeToggle, ThemeMenuSwitch } from "@/components/ui/mode-toggle";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { MobileQuickSearch, QuickSearch } from "@/components/search/quick-search";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/*
 * Layout
 * ┌──────────────────────── top bar (full width) ────────────────────────┐
 * │ ☰ logo          [ search ]          theme · alerts · avatar / login │
 * ├────────────┬─────────────────────────────────────────────────────────┤
 * │ sidebar    │ page                                                    │
 * │ feeds      │                                                         │
 * │ communities│                                                         │
 * └────────────┴─────────────────────────────────────────────────────────┘
 * Mobile: the sidebar opens as a sheet from ☰, plus a bottom tab bar.
 */

/**
 * Global "create post" link. If the current page has its own composer (home,
 * a community page) it opens that one, so posts land in the community you're
 * looking at. Otherwise it goes to the home composer; guests log in first.
 */
function CreatePostLink({
  onNavigate,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href" | "onClick"> & { onNavigate?: () => void }) {
  const { status } = useSession();
  return (
    <Link
      {...props}
      {...(status === "authenticated" && preloadPostEditorProps)}
      href={status === "authenticated" ? COMPOSE_FALLBACK_HREF : loginHref(COMPOSE_FALLBACK_HREF)}
      onClick={(e) => {
        onNavigate?.();
        if (hasComposeListener()) {
          e.preventDefault();
          // Let a closing sheet hand focus back first, then open the composer.
          setTimeout(requestCompose, 0);
        }
      }}
    />
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-up px-1 text-[10px] font-bold leading-none text-up-fg",
        className
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/* ── Skip link ─────────────────────────────────────────────────────────── */
const MAIN_ID = "main-content";

/** The first stop with Tab (#424): past the top bar and the sidebar. Outside the top bar, which slides away on phones. */
function SkipLink() {
  return (
    <Button asChild className="fixed left-3 top-3 z-50 not-focus:sr-only">
      <a
        href={`#${MAIN_ID}`}
        onClick={(e) => {
          // Moves the focus itself: following the link would add a step to Back.
          e.preventDefault();
          const main = document.getElementById(MAIN_ID);
          if (!main) return;
          // Only now, so a click on empty space in the page never takes the focus (#420).
          main.tabIndex = -1;
          main.focus();
        }}
      >
        Skip to content
      </a>
    </Button>
  );
}

/* ── User menu ─────────────────────────────────────────────────────────── */
function UserMenu({ isGlobalModerator }: { isGlobalModerator: boolean }) {
  const { data: session } = useSession();
  if (!session?.user) return null;

  const handle = session.user.username || session.user.name || "you";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-chip p-0.5 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-[3px] focus-visible:ring-ring md:pr-3"
          aria-label="Account menu"
        >
          <Avatar name={handle} src={session.user.image} size="sm" />
          <span className="hidden max-w-32 truncate text-sm font-semibold md:block">{handle}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="end">
        <div className="flex items-center gap-3 px-2 py-2">
          <Avatar name={handle} src={session.user.image} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">u/{handle}</p>
            <p className="truncate text-xs text-fg-muted">{session.user.email}</p>
          </div>
        </div>
        {session.user.username && (
          <DropdownMenuItem asChild>
            <Link href={`/u/${session.user.username}`}>
              <User /> View profile
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/saved">
            <Bookmark /> Saved
          </Link>
        </DropdownMenuItem>
        {isGlobalModerator && (
          <DropdownMenuItem asChild>
            <Link href="/moderation">
              <Shield /> Mod tools
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-1 py-1">
          <ThemeMenuSwitch />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={signOutOrToast}>
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/* ── Sidebar content (desktop aside + mobile sheet) ─────────────────────── */
function SidebarContent({
  items,
  userCommunities,
  onNavigate,
}: {
  items: NavItem[];
  userCommunities: { name: string }[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-1 p-3">
      <p className="px-3 pb-1 pt-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
        Feeds
      </p>
      {items.map(({ href, icon: Icon, label, match, badge }) => {
        const active = match(pathname);
        return (
          <Link
            key={label}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-[0.9rem] px-3 text-[15px] font-semibold transition-colors",
              active ? "bg-tint-soft text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
            )}
          >
            <Icon className={cn("size-5", active && "text-tint-text")} strokeWidth={active ? 2.4 : 2} />
            <span className="flex-1">{label}</span>
            {badge ? <Badge count={badge} /> : null}
          </Link>
        );
      })}

      <Button asChild className="mt-3" block>
        <CreatePostLink onNavigate={onNavigate}>
          <Plus className="size-5" strokeWidth={2.6} />
          Create post
        </CreatePostLink>
      </Button>

      {userCommunities.length > 0 && (
        <div className="mt-5 flex flex-col gap-0.5">
          <p className="px-3 pb-1 text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">
            My communities
          </p>
          {userCommunities.map((c) => {
            const href = `/communities/${c.name}`;
            const active = isPathWithin(pathname, href);
            return (
              <Link
                key={c.name}
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-[0.9rem] px-2 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-surface-2 text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                )}
              >
                <CommunityAvatar name={c.name} size="sm" />
                <span className="truncate">c/{c.name}</span>
              </Link>
            );
          })}
        </div>
      )}

      <LegalLinks className="mt-6 px-3" />
    </nav>
  );
}

/* ── Hide the top bar while scrolling down (mobile only) ───────────────── */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - last.current;
      if (Math.abs(delta) > 6) {
        setHidden(delta > 0 && y > 80);
        last.current = y;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return hidden;
}

/* ── Mobile bottom tab bar ─────────────────────────────────────────────── */
/**
 * Home, Communities, create, then Alerts and your avatar, which opens the
 * account drawer (#305). Guests get Home, Communities, create and "Log in",
 * which brings them back here afterwards. The same bar as the app's.
 */
function MobileTabBar({
  items,
  accountBadge,
  isGlobalModerator,
}: {
  items: NavItem[];
  accountBadge?: BadgeDisplay | null;
  isGlobalModerator: boolean;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [left, right] = [items.slice(0, 2), items.slice(2)];
  const tabClass = "group flex flex-1 flex-col items-center justify-center gap-1 pt-1 outline-none";
  const pillClass = (active: boolean) =>
    cn(
      "relative flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ease-pop group-focus-visible:ring-[3px] group-focus-visible:ring-ring",
      active ? "bg-tint-soft" : "group-active:scale-90"
    );
  const labelClass = (active: boolean) =>
    cn("text-[11px] font-semibold leading-none", active ? "text-fg" : "text-fg-muted");

  const renderItem = (item: NavItem) => {
    const { href, icon: Icon, label, match, badge, account } = item;
    const active = match(pathname);
    if (account) {
      const name = session?.user?.username || session?.user?.name || "you";
      return (
        <button
          key={label}
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Your account"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          className={tabClass}
        >
          <span className={pillClass(active)}>
            <Avatar
              name={name}
              src={session?.user?.image}
              size="xs"
              className={cn("ring-2", active ? "ring-tint" : "ring-transparent")}
            />
          </span>
          <span className={labelClass(active)}>{label}</span>
        </button>
      );
    }
    const short = label === "Notifications" ? "Alerts" : label;
    return (
      <Link key={label} href={href} aria-current={active ? "page" : undefined} aria-label={label} className={tabClass}>
        <span className={pillClass(active)}>
          <Icon
            className={cn("size-[22px] transition-colors", active ? "text-tint-text" : "text-fg-muted")}
            strokeWidth={active ? 2.4 : 2}
          />
          {badge ? <Badge count={badge} className="absolute -top-1 right-2 ring-2 ring-surface" /> : null}
        </span>
        <span className={labelClass(active)}>{short}</span>
      </Link>
    );
  };

  const member = items.some((i) => i.account);
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-surface/90 pb-safe backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto flex h-(--bottombar-h) max-w-md items-stretch px-2">
        {left.map(renderItem)}
        <div className="flex flex-1 items-center justify-center">
          <CreatePostLink
            aria-label="Create a post"
            className="-mt-6 flex size-14 items-center justify-center rounded-[1.3rem] bg-spectrum text-white shadow-float ring-4 ring-canvas transition-transform duration-300 ease-pop active:scale-90"
          >
            <Plus className="size-7" strokeWidth={2.6} />
          </CreatePostLink>
        </div>
        {right.map(renderItem)}
        {!member && (
          <LoginLink className={tabClass}>
            <span className={pillClass(false)}>
              <LogIn className="size-[22px] text-fg-muted" />
            </span>
            <span className={labelClass(false)}>Log in</span>
          </LoginLink>
        )}
      </div>
      {member && <AccountDrawer open={drawerOpen} onOpenChange={setDrawerOpen} badge={accountBadge} isGlobalModerator={isGlobalModerator} />}
    </nav>
  );
}

/* ── Shell ─────────────────────────────────────────────────────────────── */
type AppShellProps = {
  userCommunities: { name: string }[];
  /** Your staff title, for the account drawer (#305). */
  accountBadge?: BadgeDisplay | null;
  /** Shows "Mod tools" in the account menus (#603). /moderation checks access itself. */
  isGlobalModerator?: boolean;
  children: React.ReactNode;
};

export function AppShell({ userCommunities, accountBadge, isGlobalModerator = false, children }: AppShellProps) {
  const { data: session, status } = useSession();
  const { counts } = useRealtime();
  const unreadNotifications = counts.notifications;
  const items = buildNavItems(
    unreadNotifications,
    status === "authenticated" ? { username: session?.user?.username } : null
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const hidden = useHideOnScroll();
  const notice = useConnectionNotice();

  return (
    <div
      className={cn(
        "min-h-dvh bg-canvas bg-glow bg-fixed transition-[--notice-h] duration-300 ease-out-soft",
        notice && "[--notice-h:--spacing(6)]"
      )}
    >
      <SkipLink />
      {/* ── Top bar ── */}
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl transition-transform duration-300 ease-out-soft",
          hidden && !notice && "max-md:-translate-y-full"
        )}
      >
        <ConnectionBar notice={notice} />
        <div className="grid h-14 grid-cols-[auto_1fr_auto] items-center gap-3 px-2 md:h-16 md:grid-cols-[1fr_minmax(0,36rem)_1fr] md:px-4">
          {/* Left: menu + logo */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              aria-label={isSidebarOpen ? "Hide sidebar" : "Show sidebar"}
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen((v) => !v)}
            >
              <Menu className="size-[22px]" />
            </Button>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu className="size-[22px]" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[82%] gap-0 p-0 sm:w-80"
                onCloseAutoFocus={(e) => {
                  // "Create post" has moved the focus into the composer: don't take it back to the menu button (#420).
                  if (document.activeElement !== document.body) e.preventDefault();
                }}
              >
                <SheetHeader className="border-b border-line px-5 py-4">
                  <SheetTitle asChild>
                    <div>
                      <Logo />
                    </div>
                  </SheetTitle>
                </SheetHeader>
                <div className="scrollbar-none flex-1 overflow-y-auto">
                  <SidebarContent
                    items={items}
                    userCommunities={userCommunities}
                    onNavigate={() => setIsSheetOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>

            <Link href="/" aria-label="AreSocial home" className="ml-1 rounded-chip">
              <Logo />
            </Link>
          </div>

          {/* Centre: search (tablet/desktop) */}
          <div className="hidden justify-center md:flex">
            <QuickSearch />
          </div>

          {/* Right: actions */}
          <div className="flex items-center justify-end gap-1 md:gap-2">
            <MobileQuickSearch className="md:hidden" />
            {/* On phones the theme is in the account drawer, as in the app (#305). */}
            <ModeToggle className="hidden md:inline-flex" />
            {/* Messages (#340): a speech bubble, apart from the bell; on phones too, in this bar. */}
            {status === "authenticated" && (
              <Button variant="ghost" size="icon" asChild className="relative">
                <Link
                  href="/messages"
                  aria-label={counts.messages > 0 ? `Messages, ${counts.messages} unread` : "Messages"}
                >
                  <MessageCircle className="size-5" />
                  {counts.messages > 0 && (
                    <Badge count={counts.messages} className="absolute right-0.5 top-0.5 ring-2 ring-canvas" />
                  )}
                </Link>
              </Button>
            )}
            {status === "authenticated" && (
              <Button variant="ghost" size="icon" asChild className="relative hidden md:inline-flex">
                <Link href="/notifications" aria-label="Notifications">
                  <Bell className="size-5" />
                  {unreadNotifications > 0 && (
                    <Badge count={unreadNotifications} className="absolute right-0.5 top-0.5 ring-2 ring-canvas" />
                  )}
                </Link>
              </Button>
            )}
            {/* On phones your account and "Log in" are in the bottom bar (#305). */}
            {status === "authenticated" ? (
              <div className="hidden md:block">
                <UserMenu isGlobalModerator={isGlobalModerator} />
              </div>
            ) : status === "unauthenticated" ? (
              <Button size="sm" asChild className="hidden md:inline-flex">
                <LoginLink>
                  <LogIn className="hidden md:block" />
                  Log in
                </LoginLink>
              </Button>
            ) : (
              <span className="hidden size-8 animate-pulse rounded-full bg-surface-2 md:block" />
            )}
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex">
        <aside
          aria-label="Sidebar"
          // Hidden only by its width: nothing in it may take the focus.
          inert={!isSidebarOpen}
          className={cn(
            "sticky top-below-topbar hidden h-[calc(100dvh-4rem-var(--notice-h))] shrink-0 overflow-hidden border-r border-line transition-[width] duration-300 ease-out-soft md:block",
            isSidebarOpen ? "w-72" : "w-0 border-r-0"
          )}
        >
          <div className="scrollbar-none h-full w-72 overflow-y-auto">
            <SidebarContent items={items} userCommunities={userCommunities} />
          </div>
        </aside>

        <main
          id={MAIN_ID}
          onBlur={(e) => {
            // Still focused when only the window lost the focus.
            if (document.activeElement !== e.currentTarget) e.currentTarget.removeAttribute("tabindex");
          }}
          className="min-w-0 flex-1 scroll-mt-14 outline-none md:scroll-mt-16 pb-[calc(var(--bottombar-h)+var(--safe-bottom)+1.5rem)] md:pb-10"
        >
          {children}
        </main>
      </div>

      <MobileTabBar items={items} accountBadge={accountBadge} isGlobalModerator={isGlobalModerator} />
    </div>
  );
}
