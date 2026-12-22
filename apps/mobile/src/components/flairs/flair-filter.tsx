import { ScrollView } from "react-native";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { Chip } from "@/components/ui";

/**
 * A community feed's flair filter (#320), like the web's: All, then one chip
 * per flair; tapping the picked one again shows everything. Nothing when the
 * community has no flairs.
 */
export function FlairFilter({ flairs, value, onChange }: { flairs: FlairOption[]; value: string | null; onChange: (flairId: string | null) => void }) {
  if (flairs.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Filter by flair" contentContainerClassName="gap-2">
      <Chip label="All" tone="neutral" selected={value === null} onPress={() => onChange(null)} />
      {flairs.map((flair) => {
        const on = value === flair.id;
        return (
          <Chip
            key={flair.id}
            label={flair.name}
            tone="tint"
            selected={on}
            color={on ? flair.colorHex : null}
            onPress={() => onChange(on ? null : flair.id)}
            accessibilityLabel={`${flair.name} posts`}
          />
        );
      })}
    </ScrollView>
  );
}
