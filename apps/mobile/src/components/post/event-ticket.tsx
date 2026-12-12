import { View } from "react-native";
import { Clock, Users } from "lucide-react-native";
import { mixOklab } from "@aresocial/shared/design";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/theme-provider";

const MONTH = new Intl.DateTimeFormat("en", { month: "short" });
const WEEKDAY = new Intl.DateTimeFormat("en", { weekday: "long" });
const TIME = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });

/**
 * The web's event "ticket": a date stub in the event colour, a perforated
 * edge, then the day, time and how many are going. RSVP comes with the
 * events issue; for now it only shows.
 */
export function EventTicket({
  startTime,
  endTime,
  participantCount,
}: {
  startTime: string;
  endTime: string;
  participantCount: number;
}) {
  const { colors } = useTheme();
  const start = new Date(startTime);
  const end = new Date(endTime);
  // Same mixes as the web's color-mix(in oklab, …) borders and fill.
  const border = mixOklab(colors.event, 55, colors.line);
  const fill = mixOklab(colors.event, 14, colors.surface);

  return (
    <View
      accessible
      accessibilityLabel={`Event on ${WEEKDAY.format(start)} ${MONTH.format(start)} ${start.getDate()}, ${TIME.format(start)} to ${TIME.format(end)}, ${participantCount} going`}
      className="flex-row overflow-hidden rounded-[18px] border"
      style={{ borderColor: border, backgroundColor: fill }}
    >
      <View className="w-20 items-center justify-center bg-event py-3">
        <Text className="font-body-bold text-xs uppercase tracking-widest text-event-fg">{MONTH.format(start)}</Text>
        <Text className="font-display text-4xl leading-10 text-event-fg">{start.getDate()}</Text>
      </View>
      <View className="w-0 border-l-2 border-dashed" style={{ borderColor: border }}>
        <View className="absolute -left-2.5 -top-2.5 size-5 rounded-chip bg-surface" />
        <View className="absolute -bottom-2.5 -left-2.5 size-5 rounded-chip bg-surface" />
      </View>
      <View className="flex-1 justify-center gap-1 px-4 py-3">
        <Text className="font-body-semibold text-sm text-fg">{WEEKDAY.format(start)}</Text>
        <View className="flex-row items-center gap-1.5">
          <Clock size={14} color={colors["fg-muted"]} />
          <Text className="font-body text-sm text-fg-muted">
            {TIME.format(start)} – {TIME.format(end)}
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <Users size={14} color={colors["fg-muted"]} />
          <Text className="font-body text-sm text-fg-muted">{participantCount} going</Text>
        </View>
      </View>
    </View>
  );
}
