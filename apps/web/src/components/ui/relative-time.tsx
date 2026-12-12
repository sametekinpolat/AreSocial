import { formatRelativeDate } from "@/lib/format"

const FULL = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" })

/** <time> with a compact relative label and the full date on hover. */
export function RelativeTime({
  date,
  suffix = false,
  className,
}: {
  date: string | Date
  suffix?: boolean
  className?: string
}) {
  const d = typeof date === "string" ? new Date(date) : date
  return (
    <time
      dateTime={d.toISOString()}
      title={FULL.format(d)}
      className={className}
      suppressHydrationWarning
    >
      {formatRelativeDate(d, { suffix })}
    </time>
  )
}
