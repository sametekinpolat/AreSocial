import * as React from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Cover } from "@/components/ui/cover";
import { IconBadge } from "@/components/ui/icon-badge";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { CommunityTheme } from "@/components/community/community-theme";
import type { Tone } from "@/components/ui/tones";
import { cn } from "@/lib/utils";

/** Sample communities on the brand panel — each picks up its own colour. */
const SHOWCASE = [
  { name: "runners", line: "Sunrise run on Saturday" },
  { name: "photography", line: "Golden hour photo walk" },
  { name: "boardgames", line: "Catan night, 7pm" },
];

/**
 * Frame for every sign-in / sign-up / verification screen.
 * Phones: one focused column. Desktop: brand panel on the left, form on the right.
 */
export function AuthShell({
  title,
  description,
  icon,
  iconTone = "tint",
  footer,
  className,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Status screens (verify, check your email) lead with an icon. */
  icon?: React.ReactNode;
  iconTone?: Tone;
  /** Line under the form, e.g. "No account? Sign up". */
  footer?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <BrandPanel />

      <div className="flex min-w-0 flex-col px-5 pb-[calc(1.5rem+var(--safe-bottom))] pt-4 sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/" className="rounded-chip lg:invisible" aria-label="AreSocial home">
            <Logo />
          </Link>
          <ModeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center py-8">
          <div className={cn("w-full max-w-sm animate-rise", className)}>
            {icon && (
              <IconBadge tone={iconTone} size="lg" className="mb-5">
                {icon}
              </IconBadge>
            )}
            <h1 className="font-display text-[2rem] font-bold leading-tight tracking-tight [text-wrap:balance]">
              {title}
            </h1>
            {description && <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">{description}</p>}
            {children && <div className="mt-7">{children}</div>}
            {footer && <p className="mt-8 text-center text-sm text-fg-muted">{footer}</p>}
          </div>
        </main>
      </div>
    </div>
  );
}

function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden lg:block" aria-hidden>
      <Cover className="absolute inset-0 h-full sm:h-full" />
      <div className="relative flex h-full flex-col justify-between p-10 text-white xl:p-14">
        <Link href="/" tabIndex={-1} className="w-fit rounded-chip bg-white/90 px-3 py-2 text-fg shadow-float">
          <Logo />
        </Link>

        <div className="max-w-md">
          <p className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight [text-wrap:balance] xl:text-6xl">
            Find your people.
          </p>
          <p className="mt-4 text-lg text-white/85">
            Communities for every hobby, plan and late-night idea. Join one, or start your own.
          </p>

          <ul className="mt-10 space-y-3">
            {SHOWCASE.map((c, i) => (
              <CommunityTheme
                key={c.name}
                as="li"
                name={c.name}
                className="flex w-fit items-center gap-3 rounded-card bg-surface/95 py-2.5 pl-2.5 pr-5 text-fg shadow-float backdrop-blur"
                style={{ marginLeft: `${i * 1.75}rem` }}
              >
                <CommunityAvatar name={c.name} size="md" />
                <span className="leading-tight">
                  <span className="block text-sm font-bold">c/{c.name}</span>
                  <span className="block text-sm text-fg-muted">{c.line}</span>
                </span>
                <span className="ml-2 size-2.5 rounded-full bg-tint" />
              </CommunityTheme>
            ))}
          </ul>
        </div>

        <p className="text-sm text-white/70">Be kind. Have fun. Make plans.</p>
      </div>
    </aside>
  );
}
