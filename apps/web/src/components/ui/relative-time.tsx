import { formatFullDate, formatRelativeDate } from "@/lib/format"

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
      title={formatFullDate(d)}
      className={className}
      suppressHydrationWarning
    >
      {formatRelativeDate(d, { suffix })}
    </time>
  )
}
