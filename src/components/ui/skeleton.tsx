import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn(
        "animate-pulse rounded-control bg-[color-mix(in_oklab,var(--tint)_8%,var(--surface-2))]",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
