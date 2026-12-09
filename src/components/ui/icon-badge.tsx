import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { softTone, type Tone } from "./tones"

const iconBadgeVariants = cva("inline-flex shrink-0 items-center justify-center [&_svg]:shrink-0", {
  variants: {
    size: {
      sm: "size-8 rounded-[0.7rem] [&_svg]:size-4",
      md: "size-9 rounded-control [&_svg]:size-[18px]",
      lg: "size-12 rounded-[1rem] [&_svg]:size-6",
    },
  },
  defaultVariants: { size: "md" },
})

/** Square icon holder in a tone — used by section headers, lists and logs. */
function IconBadge({
  tone = "tint",
  size,
  className,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof iconBadgeVariants> & { tone?: Tone }) {
  return <span aria-hidden className={cn(iconBadgeVariants({ size }), softTone[tone], className)} {...props} />
}

export { IconBadge }
