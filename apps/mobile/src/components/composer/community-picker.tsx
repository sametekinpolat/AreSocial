import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Check, ChevronsUpDown, Sparkles } from "lucide-react-native";
import type { JoinedCommunity } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { Avatar, Sheet, Text } from "@/components/ui";
import { cx } from "@/lib/cx";
import { useTheme } from "@/theme/theme-provider";

/**
 * Where a post goes (#180), like the web composer's picker: a full-width
 * button that opens the list of communities you joined.
 */
export function CommunityPicker({
  communities,
  selected,
  onSelect,
  disabled = false,
}: {
  communities: JoinedCommunity[];
  selected: JoinedCommunity | null;
  onSelect: (community: JoinedCommunity) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={selected ? `Community: c/${selected.name}. Change` : "Choose community"}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={cx("h-12 flex-row items-center gap-2 rounded-chip bg-surface-2 pl-1.5 pr-3", disabled && "opacity-60")}
      >
        {selected ? (
          <Avatar name={selected.name} shape="squircle" size="sm" color={resolveCommunityColor(selected.name)} />
        ) : (
          <View className="size-8 items-center justify-center rounded-full bg-surface">
            <Sparkles size={14} color={colors["fg-muted"]} />
          </View>
        )}
        <Text numberOfLines={1} className={cx("flex-1 font-body-semibold text-sm", selected ? "text-fg" : "text-fg-muted")}>
          {selected ? `c/${selected.name}` : "Choose community"}
        </Text>
        <ChevronsUpDown size={14} color={colors["fg-muted"]} />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title="Post to" scroll={false}>
        <ScrollView className="max-h-96" keyboardShouldPersistTaps="handled">
          {communities.length === 0 && <Text variant="muted">There are no communities you can post in right now.</Text>}
          {communities.map((c) => {
            const current = selected?.id === c.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: current }}
                onPress={() => {
                  onSelect(c);
                  setOpen(false);
                }}
                className="h-12 flex-row items-center gap-3 rounded-control px-2 active:bg-surface-2"
              >
                <Avatar name={c.name} shape="squircle" size="sm" color={resolveCommunityColor(c.name)} />
                <Text numberOfLines={1} className="flex-1 font-body-medium text-[15px] text-fg">
                  c/{c.name}
                </Text>
                {current && <Check size={18} color={colors["tint-text"]} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </>
  );
}
