import type { ReactNode } from "react";
import { router } from "expo-router";
import type { ModPerson } from "@aresocial/shared/api";
import { displayName } from "@aresocial/shared/format";
import { SegmentedControl, Text } from "@/components/ui";
import { postRoute } from "@/lib/routes";

/** Small pieces that a community's mod tools (#270) and the site-wide ones (#464) share. */

/** "u/ada", or the fallback. */
export const person = (p: ModPerson | null, fallback = "Unknown user") => {
  const name = displayName(p, fallback);
  return p?.username ? `u/${name}` : name;
};

export const openPost = (id: string, commentId?: string) => router.push(postRoute(id, commentId));

/** Filters with counts, like the web's. */
export function Filters<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[] }) {
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((o) => ({ value: o.value, label: o.count === undefined ? o.label : `${o.label} ${o.count}` }))}
    />
  );
}

/** The small line under a row: who and when. */
export function Meta({ children }: { children: ReactNode }) {
  return <Text className="font-body text-xs text-fg-subtle">{children}</Text>;
}
