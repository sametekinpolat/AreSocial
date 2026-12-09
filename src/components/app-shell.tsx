"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  ArrowLeft,
  Bell,
  Compass,
  Home,
  LogIn,
  LogOut,
  Settings,
  Menu,
  Plus,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { COMPOSE_FALLBACK_HREF, hasComposeListener, requestCompose } from "@/lib/compose";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ModeToggle, ThemeSwitch } from "@/components/ui/mode-toggle";
import { CommunityAvatar } from "@/components/community/community-avatar";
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

type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  match: (pathname: string) => boolean;
  badge?: number;
};

/**
 * Global "create post" link. If the current page has its own composer (home,
 * a community page) it opens that one, so posts land in the community you're
 * looking at. Otherwise it goes to the home composer (or login).
 */
function CreatePostLink({
  onNavigate,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href" | "onClick"> & { onNavigate?: () => void }) {
  const { status } = useSession();
  return (
    <Link
      {...props}
      href={status === "authenticated" ? COMPOSE_FALLBACK_HREF : "/login"}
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

function buildNavItems(unread: number, username?: string | null): NavItem[] {
  return [
    { href: "/", icon: Home, label: "Home", match: (p) => p === "/" },
    {
      href: "/communities",
      icon: Compass,
      label: "Communities",
      match: (p) => p === "/communities",
    },
    {
      href: "/notifications",
      icon: Bell,
      label: "Notifications",
      match: (p) => p.startsWith("/notifications"),
      badge: unread,
    },
    {
      href: username ? `/u/${username}` : "/login",
      icon: User,
      label: "Profile",
      match: (p) => !!username && p.startsWith(`/u/${username}`),
    },
  ];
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

/* ── Search field (not wired to a backend yet) ──────────────────────────── */
function SearchField({ autoFocus, className }: { autoFocus?: boolean; className?: string }) {
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className={cn("relative w-full", className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-fg-subtle" />
      <input
        type="search"
        autoFocus={autoFocus}
        placeholder="Search posts, people or communities…"
        aria-label="Search"
        className="h-11 w-full rounded-chip border border-transparent bg-surface-2 pl-11 pr-4 text-[15px] text-fg outline-none transition-[background-color,border-color,box-shadow] placeholder:text-fg-subtle hover:bg-surface-3 focus:border-tint focus:bg-surface focus:ring-4 focus:ring-tint-soft"
      />
    </form>
  );
}

/* ── User menu ─────────────────────────────────────────────────────────── */
function UserMenu() {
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
          <Link href="/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-1 py-1">
          <ThemeSwitch />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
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
            const active = pathname.startsWith(href);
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
function MobileTabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [left, right] = [items.slice(0, 2), items.slice(2)];

  const renderItem = ({ href, icon: Icon, label, match, badge }: NavItem) => {
    const active = match(pathname);
    const short = label === "Notifications" ? "Alerts" : label;
    return (
      <Link
        key={label}
        href={href}
        aria-current={active ? "page" : undefined}
        aria-label={label}
        className="group flex flex-1 flex-col items-center justify-center gap-1 pt-1"
      >
        <span
          className={cn(
            "relative flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ease-pop",
            active ? "bg-tint-soft" : "group-active:scale-90"
          )}
        >
          <Icon
            className={cn("size-[22px] transition-colors", active ? "text-tint-text" : "text-fg-muted")}
            strokeWidth={active ? 2.4 : 2}
          />
          {badge ? <Badge count={badge} className="absolute -top-1 right-2 ring-2 ring-surface" /> : null}
        </span>
        <span className={cn("text-[11px] font-semibold leading-none", active ? "text-fg" : "text-fg-muted")}>
          {short}
        </span>
      </Link>
    );
  };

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
      </div>
    </nav>
  );
}

/* ── Shell ─────────────────────────────────────────────────────────────── */
type AppShellProps = {
  userCommunities: { name: string }[];
  unreadNotifications?: number;
  children: React.ReactNode;
};

export function AppShell({ userCommunities, unreadNotifications = 0, children }: AppShellProps) {
  const { data: session, status } = useSession();
  const items = buildNavItems(unreadNotifications, session?.user?.username);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isMobileSearchActive, setIsMobileSearchActive] = useState(false);
  const hidden = useHideOnScroll();

  return (
    <div className="min-h-dvh bg-canvas bg-glow bg-fixed">
      {/* ── Top bar ── */}
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl transition-transform duration-300 ease-out-soft",
          hidden && !isMobileSearchActive && "max-md:-translate-y-full"
        )}
      >
        {isMobileSearchActive ? (
          <div className="flex h-14 items-center gap-2 px-2 md:hidden">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close search"
              onClick={() => setIsMobileSearchActive(false)}
            >
              <ArrowLeft className="size-5" />
            </Button>
            <SearchField autoFocus />
          </div>
        ) : (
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
                <SheetContent side="left" className="w-[82%] gap-0 p-0 sm:w-80">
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
              <SearchField />
            </div>

            {/* Right: actions */}
            <div className="flex items-center justify-end gap-1 md:gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Search"
                onClick={() => setIsMobileSearchActive(true)}
              >
                <Search className="size-5" />
              </Button>
              <ModeToggle />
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
              {status === "authenticated" ? (
                <UserMenu />
              ) : status === "unauthenticated" ? (
                <Button size="sm" asChild>
                  <Link href="/login">
                    <LogIn className="hidden md:block" />
                    Log in
                  </Link>
                </Button>
              ) : (
                <span className="size-8 animate-pulse rounded-full bg-surface-2" />
              )}
            </div>
          </div>
        )}
      </header>

      {/* ── Body ── */}
      <div className="flex">
        <aside
          aria-label="Sidebar"
          className={cn(
            "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 overflow-hidden border-r border-line transition-[width] duration-300 ease-out-soft md:block",
            isSidebarOpen ? "w-72" : "w-0 border-r-0"
          )}
        >
          <div className="scrollbar-none h-full w-72 overflow-y-auto">
            <SidebarContent items={items} userCommunities={userCommunities} />
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-[calc(var(--bottombar-h)+var(--safe-bottom)+1.5rem)] md:pb-10">
          {children}
        </main>
      </div>

      <MobileTabBar items={items} />
    </div>
  );
}
