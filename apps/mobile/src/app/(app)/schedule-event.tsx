import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CalendarPlus, MoonStar } from "lucide-react-native";
import { EventTicket } from "@/components/post/event-ticket";
import { FormScreen } from "@/components/layout/form-screen";
import { Button, Chip, Field, InlineAlert, Input, Text, useToast } from "@/components/ui";
import { useCreateEvent } from "@/hooks/use-events";
import { errorMessage } from "@/lib/errors";
import { addHours, eventWindow, parseTime, timeProblem, toDateValue, upcomingDays } from "@/lib/events";
import { CommunityTheme } from "@/theme/theme-provider";

const TITLE_MAX = 120;
const DESCRIPTION_MAX = 1000;
const DURATIONS = [1, 2, 3] as const;
const DAY = new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short" });

/**
 * Schedule an event (#163), for moderators who manage posts, like the web's
 * form: a live ticket preview, quick durations, and events that run past
 * midnight. A pinned post announcing it is shared in the community.
 */
export default function ScheduleEventScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const toast = useToast();
  const create = useCreateEvent(name);
  const [now] = useState(() => Date.now());
  const days = useMemo(() => upcomingDays(new Date(now), 60), [now]);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => toDateValue(new Date(now + 86_400_000)));
  const [startText, setStartText] = useState("18:00");
  const [endText, setEndText] = useState("20:00");
  const [touched, setTouched] = useState(false);

  const { start, end, endsNextDay } = eventWindow(date, startText, endText);
  const titleError = title.trim().length < 3 ? "Give it a title (at least 3 characters)." : null;
  const timeError = timeProblem(start, end, now);
  const duration = start && end ? Math.round((end.getTime() - start.getTime()) / 3_600_000) : null;
  const startTime = parseTime(startText);

  function submit() {
    setTouched(true);
    if (titleError || timeError || !start || !end || create.isPending) return;
    create.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      },
      {
        onSuccess: ({ postId }) => {
          toast("Event scheduled and announced.", "success");
          router.replace({ pathname: "/posts/[id]", params: { id: postId } });
        },
      }
    );
  }

  return (
    <CommunityTheme name={name} style={{ flex: 1 }}>
      <FormScreen>
        <Stack.Screen options={{ title: "Schedule an event" }} />

        <View className="gap-2">
          <Text className="font-body-bold text-xs uppercase tracking-widest text-fg-subtle">Preview</Text>
          <View className="gap-2 rounded-[18px] border border-line bg-surface p-3">
            <Text numberOfLines={2} className={title.trim() ? "font-display-semibold text-base text-fg" : "font-display-semibold text-base text-fg-subtle"}>
              {title.trim() || "Your event title"}
            </Text>
            {start && end ? (
              <EventTicket startTime={start.toISOString()} endTime={end.toISOString()} participantCount={0} />
            ) : (
              <View className="rounded-[18px] border border-dashed border-line-strong p-4">
                <Text variant="small">Pick a date and time to see the ticket.</Text>
              </View>
            )}
          </View>
        </View>

        <Field label="Title" nativeID="event-title" error={touched ? titleError : null} hint={`${title.length}/${TITLE_MAX}`}>
          <Input
            value={title}
            onChangeText={setTitle}
            accessibilityLabelledBy="event-title"
            accessibilityLabel="Title"
            maxLength={TITLE_MAX}
            placeholder="Sunrise run at the pier"
            invalid={touched && !!titleError}
            editable={!create.isPending}
          />
        </Field>

        <View className="gap-2">
          <Text variant="label">When</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" accessibilityLabel="Date">
            {days.map((day) => {
              const [y, m, d] = day.split("-").map(Number);
              return (
                <Chip
                  key={day}
                  tone="event"
                  selected={day === date}
                  label={DAY.format(new Date(y, m - 1, d))}
                  onPress={() => setDate(day)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: day === date }}
                />
              );
            })}
          </ScrollView>
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text variant="small">Starts</Text>
              <Input
                value={startText}
                onChangeText={setStartText}
                onBlur={() => setStartText((t) => parseTime(t) ?? t)}
                accessibilityLabel="Start time, 24-hour"
                keyboardType="numbers-and-punctuation"
                placeholder="18:00"
                maxLength={5}
                invalid={touched && !!timeError}
                editable={!create.isPending}
              />
            </View>
            <View className="flex-1 gap-1">
              <Text variant="small">Ends</Text>
              <Input
                value={endText}
                onChangeText={setEndText}
                onBlur={() => setEndText((t) => parseTime(t) ?? t)}
                accessibilityLabel="End time, 24-hour"
                keyboardType="numbers-and-punctuation"
                placeholder="20:00"
                maxLength={5}
                invalid={touched && !!timeError}
                editable={!create.isPending}
              />
            </View>
          </View>
          <View className="flex-row flex-wrap items-center gap-2 pt-1">
            <Text className="font-body-semibold text-xs text-fg-muted">Duration</Text>
            {DURATIONS.map((h) => (
              <Chip
                key={h}
                tone="event"
                selected={duration === h}
                label={`${h}h`}
                disabled={!startTime || create.isPending}
                onPress={() => startTime && setEndText(addHours(startTime, h))}
                accessibilityLabel={`${h} hour${h === 1 ? "" : "s"}`}
              />
            ))}
            {endsNextDay && <Chip tone="neutral" icon={MoonStar} label="Ends the next day" />}
          </View>
          {touched && timeError && (
            <Text variant="small" className="text-danger" accessibilityLiveRegion="polite">
              {timeError}
            </Text>
          )}
        </View>

        <Field label="Details (optional)" nativeID="event-details" hint={`${description.length}/${DESCRIPTION_MAX}`}>
          <Input
            value={description}
            onChangeText={setDescription}
            accessibilityLabelledBy="event-details"
            accessibilityLabel="Details"
            multiline
            maxLength={DESCRIPTION_MAX}
            placeholder="Where to meet, what to bring…"
            className="h-28 py-3"
            textAlignVertical="top"
            editable={!create.isPending}
          />
        </Field>

        {create.isError && <InlineAlert tone="danger">{errorMessage(create.error)}</InlineAlert>}

        <View className="gap-2">
          <Button block size="lg" variant="event" icon={CalendarPlus} loading={create.isPending} onPress={submit}>
            Schedule event
          </Button>
          <Text variant="small" className="text-center text-fg-subtle">
            A post announcing the event is shared in c/{name}.
          </Text>
        </View>
      </FormScreen>
    </CommunityTheme>
  );
}
