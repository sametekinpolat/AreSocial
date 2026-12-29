import { useState } from "react";
import { View } from "react-native";
import { CalendarCheck, CalendarPlus, Clock, Users } from "lucide-react-native";
import { mixOklab } from "@aresocial/shared/design";
import { deviceSharesEventZone, EVENT_TIME_ZONE_LABEL, eventTimeParts } from "@aresocial/shared/event-time";
import { Button, Text } from "@/components/ui";
import { useTheme } from "@/theme/theme-provider";

/**
 * The web's event "ticket": a date stub in the event colour, a perforated
 * edge, then the day, time and how many are going, and the RSVP button
 * when `onRsvp` is given (#163). Ended events say so instead.
 * Times are Istanbul time (#360); a phone in another zone says so.
 */
export function EventTicket({
  startTime,
  endTime,
  participantCount,
  isParticipating = false,
  onRsvp,
  disabled,
}: {
  startTime: string;
  endTime: string;
  participantCount: number;
  isParticipating?: boolean;
  onRsvp?: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const start = eventTimeParts(startTime);
  const end = eventTimeParts(endTime);
  const showZone = !deviceSharesEventZone(startTime);
  const [now] = useState(() => Date.now());
  const isPast = new Date(endTime).getTime() < now;
  // Same mixes as the web's color-mix(in oklab, …) borders and fill.
  const border = mixOklab(colors.event, 55, colors.line);
  const fill = mixOklab(colors.event, 14, colors.surface);

  return (
    <View
      className="flex-row overflow-hidden rounded-[18px] border"
      style={{ borderColor: border, backgroundColor: fill }}
    >
      {/* The label beside it reads the full date (#429). */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="w-20 items-center justify-center bg-event py-3"
      >
        <Text className="font-body-bold text-xs uppercase tracking-widest text-event-fg">{start.month}</Text>
        <Text className="font-display text-4xl leading-10 text-event-fg">{start.day}</Text>
      </View>
      <View className="w-0 border-l-2 border-dashed" style={{ borderColor: border }}>
        <View className="absolute -left-2.5 -top-2.5 size-5 rounded-chip bg-surface" />
        <View className="absolute -bottom-2.5 -left-2.5 size-5 rounded-chip bg-surface" />
      </View>
      <View
        accessible
        accessibilityLabel={`Event on ${start.weekday} ${start.day} ${start.month}, ${start.time} to ${end.time}${showZone ? ` ${EVENT_TIME_ZONE_LABEL}` : ""}, ${participantCount} going${isPast ? ", ended" : ""}`}
        className="flex-1 justify-center gap-1 py-3 pl-4"
      >
        <Text className="font-body-semibold text-sm text-fg">{start.weekday}</Text>
        <View className="flex-row items-center gap-1.5">
          <Clock size={14} color={colors["fg-muted"]} />
          <Text className="font-body text-sm text-fg-muted">
            {start.time} – {end.time}
          </Text>
        </View>
        {showZone && <Text className="font-body text-xs text-fg-subtle">{EVENT_TIME_ZONE_LABEL}</Text>}
        <View className="flex-row items-center gap-1.5">
          <Users size={14} color={colors["fg-muted"]} />
          <Text className="font-body text-sm text-fg-muted">{participantCount} going</Text>
        </View>
      </View>
      <View className="justify-center pr-3">
        {isPast ? (
          <Text className="font-body-semibold text-xs text-fg-subtle">Ended</Text>
        ) : (
          onRsvp && (
            <Button
              size="sm"
              variant={isParticipating ? "outline" : "event"}
              icon={isParticipating ? CalendarCheck : CalendarPlus}
              onPress={onRsvp}
              disabled={disabled}
              accessibilityState={{ selected: isParticipating, disabled: !!disabled }}
              accessibilityLabel={isParticipating ? "Going. Tap to cancel your RSVP" : "RSVP"}
            >
              {isParticipating ? "Going" : "RSVP"}
            </Button>
          )
        )}
      </View>
    </View>
  );
}
