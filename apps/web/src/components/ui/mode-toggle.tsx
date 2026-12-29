"use client"

import * as React from "react"
import { Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

const noopSubscribe = () => () => {}

/** Icon button that flips between light and dark. */
export function ModeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  // The server can't know the theme; only trust it after hydration.
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false)
  const isDark = mounted && resolvedTheme === "dark"

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("overflow-hidden", className)}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={!mounted ? "Toggle theme" : isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      <Sun className="size-5 rotate-0 scale-100 transition-transform duration-300 dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute size-5 rotate-90 scale-0 transition-transform duration-300 dark:rotate-0 dark:scale-100" />
    </Button>
  )
}

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
] as const

const GROUP_CLASS = "grid grid-cols-3 gap-1 rounded-chip bg-surface-2 p-1"
const optionClass = (active: boolean) =>
  cn(
    "flex h-8 items-center justify-center gap-1.5 rounded-chip text-xs font-semibold text-fg-muted transition-colors",
    active ? "bg-surface text-fg shadow-card" : "hover:text-fg"
  )

function useThemeChoice() {
  const { theme, setTheme } = useTheme()
  // false on the server, true after hydration — avoids a theme mismatch
  const mounted = React.useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  )
  return { value: mounted ? (theme ?? null) : null, setTheme }
}

/** Three-way segmented switch (light / dark / system) for settings & drawers. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { value: theme, setTheme } = useThemeChoice()
  return (
    <RadioGroup aria-label="Theme" value={theme} onValueChange={setTheme} className={cn(GROUP_CLASS, className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <RadioGroupItem key={value} value={value} className={optionClass(theme === value)}>
          <Icon className="size-3.5" />
          {label}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  )
}

/** The same switch as items of a menu, where the keyboard reaches nothing else (#424). The menu stays open. */
export function ThemeMenuSwitch() {
  const { value: theme, setTheme } = useThemeChoice()
  return (
    <DropdownMenuPrimitive.RadioGroup aria-label="Theme" value={theme ?? ""} onValueChange={setTheme} className={GROUP_CLASS}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <DropdownMenuPrimitive.RadioItem
          key={value}
          value={value}
          onSelect={(e) => e.preventDefault()}
          className={cn(optionClass(theme === value), "cursor-pointer select-none")}
        >
          <Icon className="size-3.5" />
          {label}
        </DropdownMenuPrimitive.RadioItem>
      ))}
    </DropdownMenuPrimitive.RadioGroup>
  )
}
