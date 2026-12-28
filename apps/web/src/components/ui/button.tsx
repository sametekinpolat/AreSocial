import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * AreSocial button.
 * - Pill shaped, with a tactile "press" shadow on filled variants.
 * - `primary` follows the current tint, so inside a community scope it
 *   automatically uses that community's colour.
 * - Legacy shadcn variant names (default/secondary/destructive) are kept
 *   as aliases so unmigrated pages keep working.
 */
const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-chip font-semibold",
    "transition-[background-color,color,box-shadow,transform] duration-150 ease-out-soft",
    "outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
    "disabled:pointer-events-none disabled:opacity-45",
    "active:translate-y-px",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.15em]",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-tint text-tint-fg shadow-press hover:brightness-105 active:shadow-none",
        accent:
          "bg-accent-fill text-accent-fill-fg shadow-press hover:brightness-110 active:shadow-none",
        event:
          "bg-event text-event-fg shadow-press hover:brightness-95 active:shadow-none",
        soft: "bg-tint-soft text-tint-text hover:bg-[color-mix(in_oklab,var(--tint)_22%,var(--surface))]",
        outline:
          "border border-line-strong bg-surface text-fg hover:border-tint-line hover:bg-tint-softer",
        ghost:
          "text-fg-muted hover:bg-surface-2 hover:text-fg aria-expanded:bg-surface-2 aria-expanded:text-fg",
        danger:
          "bg-danger-soft text-danger hover:bg-danger-fill hover:text-danger-fill-fg",
        link: "h-auto rounded-none px-0 text-tint-text underline-offset-4 hover:underline active:translate-y-0",

        // legacy aliases
        default:
          "bg-tint text-tint-fg shadow-press hover:brightness-105 active:shadow-none",
        secondary:
          "bg-tint-soft text-tint-text hover:bg-[color-mix(in_oklab,var(--tint)_22%,var(--surface))]",
        destructive:
          "bg-danger-soft text-danger hover:bg-danger-fill hover:text-danger-fill-fg",
      },
      size: {
        xs: "h-7 px-2.5 text-xs",
        sm: "h-9 px-3.5 text-sm",
        md: "h-11 px-5 text-[15px]",
        lg: "h-13 px-6 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-xs": "size-7",
        "icon-lg": "size-13",
        // legacy alias
        default: "h-11 px-5 text-[15px]",
      },
      block: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "primary"}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
