import { useState } from "react";
import { Pressable, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  CalendarDays,
  Clock3,
  CloudOff,
  Crown,
  Flame,
  MessageCircle,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Users,
  UsersRound,
} from "lucide-react-native";
import type { CommunityResponse } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { formatCount, formatMonthYear } from "@aresocial/shared/format";
import type { CommunityPostSort } from "@aresocial/shared/validations/api";
import { PostList } from "@/components/post/post-list";
import { Avatar, Button, Card, Chip, EmptyState, Screen, SectionCard, SegmentedControl, Skeleton, Text } from "@/components/ui";
import { useCommunity, useCommunityPosts } from "@/hooks/use-posts";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { CommunityTheme } from "@/theme/theme-provider";

const SORTS = [
  { value: "new", label: "New", icon: Clock3 },
  { value: "top", label: "Top", icon: TrendingUp },
  { value: "controversial", label: "Controversial", icon: Flame },
] as const;

/** A community's page (#173), in its colour, like the web's on a phone: a Posts / About switch. */
export default function CommunityScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const community = useCommunity(name);
  const [tab, setTab] = useState<"posts" | "about">("posts");
  const [sort, setSort] = useState<CommunityPostSort>("new");
  const posts = useCommunityPosts(name, sort);

  return (
    <CommunityTheme name={name} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `c/${name}` }} />
      {community.data ? (
        <PostList
          query={posts}
          context="community"
          header={
            <View className="gap-4 pb-3">
              <CommunityHeader data={community.data} />
              <SegmentedControl
                label="Community sections"
                value={tab}
                onChange={setTab}
                options={[
                  { value: "posts", label: "Posts" },
                  { value: "about", label: "About" },
                ]}
              />
              {tab === "posts" && (
                <>
                  <SegmentedControl label="Sort posts" value={sort} onChange={setSort} options={SORTS} />
                  <GuestCallout name={name} />
                </>
              )}
            </View>
          }
          footer={tab === "about" ? <About data={community.data} /> : undefined}
          empty={{
            icon: MessageCircle,
            title: "No posts yet",
            description: `Be the first to share something with c/${name}.`,
          }}
        />
      ) : community.isPending ? (
        <View accessibilityLabel="Loading community" className="gap-3 p-3">
          <Skeleton className="h-24 w-full rounded-card" />
          <Skeleton className="size-20 rounded-[24px]" />
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="h-4 w-full" />
        </View>
      ) : (
        <Screen>
          {isApiError(community.error, "NOT_FOUND") ? (
            <EmptyState
              icon={UsersRound}
              title="This community doesn't exist or was removed"
              description="Check the name, or search for a community to join."
            />
          ) : (
            <EmptyState
              icon={CloudOff}
              tone="danger"
              title="Couldn't load this community"
              description={errorMessage(community.error)}
              action={<Button onPress={() => void community.refetch()}>Try again</Button>}
            />
          )}
        </Screen>
      )}
    </CommunityTheme>
  );
}

function CommunityHeader({ data }: { data: CommunityResponse }) {
  const { community, events } = data;
  return (
    <View>
      <View className="h-24 rounded-card bg-tint opacity-90" />
      <View className="-mt-10 ml-3 self-start rounded-[28px] border-4 border-canvas">
        <Avatar name={community.name} shape="squircle" size="xl" color={resolveCommunityColor(community.name)} />
      </View>
      <Text accessibilityRole="header" className="mt-3 font-display text-3xl text-fg tracking-tight">
        c/{community.name}
      </Text>
      <View className="mt-2 flex-row flex-wrap gap-2">
        <Chip
          tone="tint"
          icon={Users}
          label={`${formatCount(community.memberCount)} ${community.memberCount === 1 ? "member" : "members"}`}
        />
        {events.length > 0 && <Chip tone="event" icon={CalendarDays} label={`${events.length} upcoming`} />}
        {community.isNsfw && <Chip tone="danger" icon={ShieldAlert} label="NSFW" />}
      </View>
      {community.description && <Text className="mt-3 font-body text-[15px] leading-6 text-fg-muted">{community.description}</Text>}
    </View>
  );
}

/** Guests see the web's "Log in to post, vote and RSVP." Joining comes with the communities issue. */
function GuestCallout({ name }: { name: string }) {
  const { status } = useSession();
  if (status === "signed-in") return null;
  return (
    <View className="flex-row items-center gap-3 rounded-card border border-tint-line bg-tint-softer p-4">
      <Avatar name={name} shape="squircle" color={resolveCommunityColor(name)} />
      <Text className="flex-1 font-body-medium text-sm text-fg">Log in to post, vote and RSVP.</Text>
      <Button size="sm" onPress={() => router.push("/login")}>
        Log in
      </Button>
    </View>
  );
}

const SHORT_MONTH = new Intl.DateTimeFormat("en", { month: "short" });
const TIME = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" });

function About({ data }: { data: CommunityResponse }) {
  const { community, moderators, events } = data;
  return (
    <View className="gap-4">
      <SectionCard title={`About c/${community.name}`}>
        {community.description && <Text variant="muted">{community.description}</Text>}
        <View className="flex-row gap-3">
          <Stat tone="tint" label="Members" value={formatCount(community.memberCount)} />
          <Stat label="Created" value={formatMonthYear(community.createdAt)} />
        </View>
      </SectionCard>

      {events.length > 0 && (
        <SectionCard title="Upcoming events" icon={CalendarDays}>
          <View className="-mx-2 gap-1">
            {events.map((event) => {
              const start = new Date(event.startTime);
              const open = event.postId
                ? () => router.push({ pathname: "/posts/[id]", params: { id: event.postId! } })
                : undefined;
              return (
                <Pressable
                  key={event.id}
                  onPress={open}
                  disabled={!open}
                  accessibilityRole={open ? "link" : undefined}
                  className="flex-row items-center gap-3 rounded-[14px] p-2 active:bg-surface-2"
                >
                  <View className="w-11 items-center rounded-[11px] bg-event py-1">
                    <Text className="font-body-bold text-[10px] uppercase text-event-fg">{SHORT_MONTH.format(start)}</Text>
                    <Text className="font-display text-lg leading-5 text-event-fg">{start.getDate()}</Text>
                  </View>
                  <View className="flex-1">
                    <Text numberOfLines={2} className="font-body-semibold text-sm text-fg">
                      {event.title}
                    </Text>
                    <Text className="mt-0.5 font-body text-xs text-fg-muted">
                      {TIME.format(start)} · {event.participantCount} going
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </SectionCard>
      )}

      {community.rules.length > 0 && (
        <SectionCard title="Rules" icon={ScrollText}>
          <View className="gap-3">
            {[...community.rules]
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((rule, i) => (
                <View key={rule.id} className="flex-row gap-3">
                  <Text className="w-5 font-body-bold text-sm text-tint-text">{i + 1}.</Text>
                  <View className="flex-1 gap-0.5">
                    <Text className="font-body-semibold text-sm text-fg">{rule.title}</Text>
                    {rule.description && <Text variant="small">{rule.description}</Text>}
                  </View>
                </View>
              ))}
          </View>
        </SectionCard>
      )}

      {moderators.length > 0 && (
        <SectionCard title="Moderators" icon={ShieldCheck}>
          <View className="gap-2">
            {moderators.map((mod) => (
              <View key={mod.userId} className="flex-row items-center gap-3">
                <Avatar name={mod.handle} uri={mod.image} size="sm" />
                <Text numberOfLines={1} className="flex-1 font-body-semibold text-sm text-fg">
                  u/{mod.handle}
                </Text>
                {mod.userId === community.ownerId && <Chip tone="tint" icon={Crown} label="Owner" />}
              </View>
            ))}
          </View>
        </SectionCard>
      )}
    </View>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "tint" }) {
  return (
    <Card className={tone === "tint" ? "flex-1 gap-0.5 border-tint-line bg-tint-softer p-3" : "flex-1 gap-0.5 bg-surface-2 p-3"}>
      <Text variant="small">{label}</Text>
      <Text className={tone === "tint" ? "font-display text-xl text-tint-text" : "font-display text-base text-fg"}>{value}</Text>
    </Card>
  );
}
