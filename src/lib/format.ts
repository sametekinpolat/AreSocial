const SHORT_DATE = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "now", "5m", "3h", "2d", or "12 Mar 2026" — compact, mobile friendly. */
export function formatRelativeDate(input: string | Date, { suffix = true } = {}) {
  const date = typeof input === "string" ? new Date(input) : input;
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  const tail = suffix ? " ago" : "";

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m${tail}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h${tail}`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d${tail}`;
  return SHORT_DATE.format(date);
}

/** 999 → "999", 1250 → "1.2k" */
export function formatCount(n: number) {
  const abs = Math.abs(n);
  if (abs < 1000) return String(n);
  if (abs < 1_000_000) return `${(n / 1000).toFixed(abs < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m`;
}

export function initialsFrom(name: string | null | undefined) {
  const clean = (name ?? "").replace(/^[@cu]\//, "").trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : clean.slice(0, 2);
  return letters.toUpperCase();
}
