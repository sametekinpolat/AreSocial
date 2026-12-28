import { ScrollView } from "react-native";
import type { FlairOption } from "@aresocial/shared/validations/flair";
import { ToggleChip } from "@/components/ui";

/**
 * A community feed's flair filter (#320), like the web's: All, then one chip
 * per flair; tapping the picked one again shows everything. Nothing when the
 * community has no flairs.
 */
export function FlairFilter({ flairs, value, onChange }: { flairs: FlairOption[]; value: string | null; onChange: (flairId: string | null) => void }) {
  if (flairs.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Filter by flair" className="-my-1" contentContainerClassName="gap-2 py-1">
      <ToggleChip label="All" tone="neutral" pressed={value === null} onPress={() => onChange(null)} />
      {flairs.map((flair) => {
        const on = value === flair.id;
        return (
          <ToggleChip
            key={flair.id}
            label={flair.name}
            pressed={on}
            color={flair.colorHex}
            onPress={() => onChange(on ? null : flair.id)}
            accessibilityLabel={`${flair.name} posts`}
          />
        );
      })}
    </ScrollView>
  );
}
