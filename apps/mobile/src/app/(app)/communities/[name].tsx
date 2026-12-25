import { useState } from "react";
import { Pressable, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  Ban,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Check,
  Clock3,
  CloudOff,
  Crown,
  Flame,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  ScrollText,
  Settings,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Tag,
  TrendingUp,
  UserPlus,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { CommunityEvent, CommunityResponse } from "@aresocial/shared/api";
import { resolveCommunityColor } from "@aresocial/shared/design";
import { eventTimeParts } from "@aresocial/shared/event-time";
import { BANNED_MESSAGE } from "@aresocial/shared/restrictions";
import { formatCount, formatMonthYear } from "@aresocial/shared/format";
import type { CommunityPostSort } from "@aresocial/shared/validations/api";
import { ComposePrompt } from "@/components/composer/compose-prompt";
import { FlairFilter } from "@/components/flairs/flair-filter";
import { PostList } from "@/components/post/post-list";
import { SearchOverlay } from "@/components/search/search-overlay";
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  InlineAlert,
  Input,
  Screen,
  SectionCard,
  SegmentedControl,
  Sheet,
  Skeleton,
  Text,
  useToast,
} from "@/components/ui";
import { UserName } from "@/components/user/user-name";
import { useInvite, useMembership } from "@/hooks/use-communities";
import { useRsvp } from "@/hooks/use-events";
import { moderationKeys, useModerationPanel } from "@/hooks/use-moderation";
import { postKeys, useCommunity, useCommunityPosts } from "@/hooks/use-posts";
import { errorMessage, isApiError } from "@/lib/errors";
import { useSession } from "@/providers/session";
import { CommunityTheme, useTheme } from "@/theme/theme-provider";

const SORTS = [
  { value: "new", label: "New", icon: Clock3 },
  { value: "top", label: "Top", icon: TrendingUp },
  { value: "controversial", label: "Controversial", icon: Flame },
] as const;

/**
 * A community's page (#173), in its colour, like the web's on a phone: a
 * Posts / About switch. `?flair=id` (a post's flair chip, #320) opens the
 * feed filtered by that flair.
 */
export default function CommunityScreen() {
  const params = useLocalSearchParams<{ name: string; flair?: string }>();
  const name = params.name;
  const community = useCommunity(name);
  const [tab, setTab] = useState<"posts" | "about">("posts");
  const [sort, setSort] = useState<CommunityPostSort>("new");
  const [flair, setFlair] = useState<string | null>(params.flair || null);
  const posts = useCommunityPosts(name, sort, flair);
  const queryClient = useQueryClient();
  // With the number of reports on "Mod tools", when it's shown.
  const refresh = () =>
    Promise.all([community.refetch(), queryClient.refetchQueries({ queryKey: moderationKeys.panel(name), exact: true, type: "active" })]);

  return (
    <CommunityTheme name={name} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `c/${name}`, headerRight: () => <CommunitySearchButton name={name} /> }} />
      {community.data ? (
        <PostList
          query={posts}
          queryKey={postKeys.community(name, sort, flair)}
          onRefresh={refresh}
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
                  <FlairFilter flairs={community.data.community.flairs} value={flair} onChange={setFlair} />
                  {community.data.community.isClosed ? (
                    <Notice icon={Lock} text="This community is closed. You can still read its posts, but nothing new can be added." />
                  ) : (
                    <>
                      <JoinCallout data={community.data} />
                      {community.data.viewer.isMember && <ComposePrompt community={community.data.community.name} />}
                    </>
                  )}
                </>
              )}
            </View>
          }
          keyboardAware
          footer={tab === "about" ? <About data={community.data} /> : undefined}
          empty={
            flair
              ? { icon: Tag, title: "No posts with this flair", description: "Pick another flair, or All to see every post." }
              : { icon: MessageCircle, title: "No posts yet", description: `Be the first to share something with c/${name}.` }
          }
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

/** Search from a community's page (#268): its first suggestion searches inside the community, like the web. */
function CommunitySearchButton({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={() => setOpen(true)} hitSlop={8} className="size-9 items-center justify-center">
        <Search size={20} color={colors.fg} />
      </Pressable>
      <SearchOverlay open={open} onClose={() => setOpen(false)} community={name} />
    </>
  );
}

function CommunityHeader({ data }: { data: CommunityResponse }) {
  const { community, events } = data;
  const { status, user } = useSession();
  const isOwner = status === "signed-in" && user?.id === community.ownerId;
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
        {community.isClosed && <Chip icon={Lock} label="Closed" />}
        {community.isNsfw && <Chip tone="danger" icon={ShieldAlert} label="NSFW" />}
      </View>
      {community.description && <Text className="mt-3 font-body text-[15px] leading-6 text-fg-muted">{community.description}</Text>}
      <View className="mt-4 flex-row flex-wrap gap-2">
        <MembershipButton data={data} isOwner={isOwner} />
        {data.viewer.canManageSettings && (
          <Button
            variant="outline"
            icon={Settings}
            onPress={() => router.push({ pathname: "/community-settings/[name]", params: { name: community.name } })}
            accessibilityLabel={`Settings for c/${community.name}`}
          >
            Settings
          </Button>
        )}
        {data.viewer.hasModerationAccess && <ModToolsButton name={community.name} />}
      </View>
    </View>
  );
}

/**
 * Join, or "Joined" with a sheet to leave, like the web's dropdown (#163).
 * The owner can't leave, so they see an "Owner" badge.
 */
function MembershipButton({ data, isOwner }: { data: CommunityResponse; isOwner: boolean }) {
  const { community, viewer } = data;
  const { setMember, isPending } = useMembership(community.name, { isMember: viewer.isMember, memberCount: community.memberCount });
  const [leaveOpen, setLeaveOpen] = useState(false);

  if (isOwner) return <Chip tone="tint" selected icon={Crown} label="Owner" accessibilityLabel={`You own c/${community.name}`} />;
  // Closed (#196): nobody can join; members can still leave.
  if (!viewer.isMember && community.isClosed) return null;
  if (!viewer.isMember && viewer.isBanned) return <Chip tone="danger" icon={Ban} label="Banned" />;
  if (!viewer.isMember) {
    return (
      <Button icon={Plus} onPress={() => setMember(true)} disabled={isPending} accessibilityLabel={`Join c/${community.name}`}>
        Join
      </Button>
    );
  }
  return (
    <>
      <Button
        variant="soft"
        icon={Check}
        onPress={() => setLeaveOpen(true)}
        disabled={isPending}
        accessibilityHint="Shows the option to leave"
      >
        Joined
      </Button>
      <Sheet open={leaveOpen} onClose={() => setLeaveOpen(false)} title={`Leave c/${community.name}?`}>
        <Text variant="muted">Its posts stay readable, and you can join again any time.</Text>
        <Button
          block
          variant="danger"
          icon={LogOut}
          onPress={() => {
            setLeaveOpen(false);
            setMember(false);
          }}
        >
          {`Leave c/${community.name}`}
        </Button>
        <Button block variant="ghost" onPress={() => setLeaveOpen(false)}>
          Cancel
        </Button>
      </Sheet>
    </>
  );
}

/** "Mod tools" for the community's moderators (#270), with the number of reports waiting. */
function ModToolsButton({ name }: { name: string }) {
  const panel = useModerationPanel(name);
  const pending = panel.data?.pendingReports ?? 0;
  return (
    <Button
      variant="outline"
      icon={Shield}
      onPress={() => router.push({ pathname: "/moderation/[name]", params: { name } })}
      accessibilityLabel={pending > 0 ? `Mod tools, ${pending} reports waiting` : "Mod tools"}
    >
      {pending > 0 ? `Mod tools · ${pending}` : "Mod tools"}
    </Button>
  );
}

/** Instead of the Join box and composer: a closed community (#196) or a ban (#401), like the web. */
function Notice({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="text" className="flex-row items-start gap-2 rounded-card border border-line bg-surface-2 p-4">
      <Icon size={16} color={colors["fg-muted"]} style={{ marginTop: 2 }} />
      <Text className="flex-1 font-body-medium text-sm text-fg-muted">{text}</Text>
    </View>
  );
}

/**
 * Above the posts, like the web: guests see "Log in to post, vote and RSVP.",
 * signed-in non-members a Join box. Members see nothing until the composer (#180).
 */
function JoinCallout({ data }: { data: CommunityResponse }) {
  const { status } = useSession();
  const { community, viewer } = data;
  const { setMember, isPending } = useMembership(community.name, { isMember: viewer.isMember, memberCount: community.memberCount });
  const signedIn = status === "signed-in";
  if (signedIn && viewer.isMember) return null;
  if (signedIn && viewer.isBanned) return <Notice icon={Ban} text={BANNED_MESSAGE} />;
  return (
    <View className="flex-row items-center gap-3 rounded-card border border-tint-line bg-tint-softer p-4">
      <Avatar name={community.name} shape="squircle" color={resolveCommunityColor(community.name)} />
      <Text className="flex-1 font-body-medium text-sm text-fg">
        {signedIn ? `Join c/${community.name} to start posting.` : "Log in to post, vote and RSVP."}
      </Text>
      <Button size="sm" disabled={isPending} onPress={signedIn ? () => setMember(true) : () => router.push("/login")}>
        {signedIn ? "Join" : "Log in"}
      </Button>
    </View>
  );
}

function About({ data }: { data: CommunityResponse }) {
  const { community, moderators, events, viewer } = data;
  const { status } = useSession();
  return (
    <View className="gap-4">
      <SectionCard title={`About c/${community.name}`}>
        {community.description && <Text variant="muted">{community.description}</Text>}
        <View className="flex-row gap-3">
          <Stat tone="tint" label="Members" value={formatCount(community.memberCount)} />
          <Stat label="Created" value={formatMonthYear(community.createdAt)} />
        </View>
      </SectionCard>

      {(events.length > 0 || viewer.canManagePosts) && (
        <SectionCard
          title="Upcoming events"
          icon={CalendarDays}
          action={
            viewer.canManagePosts && !community.isClosed ? (
              <Button
                variant="soft"
                size="sm"
                icon={CalendarPlus}
                accessibilityLabel="Schedule an event"
                onPress={() => router.push({ pathname: "/schedule-event", params: { name: community.name } })}
              >
                Schedule
              </Button>
            ) : undefined
          }
        >
          {events.length === 0 ? (
            <Text variant="small">No upcoming events yet.</Text>
          ) : (
            <View className="-mx-2 gap-1">
              {events.map((event) => (
                <EventRow key={event.id} event={event} isClosed={community.isClosed} />
              ))}
            </View>
          )}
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
                  <UserName username={mod.username} label={mod.handle} badge={mod.badge} className="font-body-semibold text-sm text-fg" />
                </Text>
                {mod.userId === community.ownerId && <Chip tone="tint" icon={Crown} label="Owner" />}
              </View>
            ))}
          </View>
        </SectionCard>
      )}

      {status === "signed-in" && viewer.isMember && !community.isClosed && <InviteCard name={community.name} />}
    </View>
  );
}

/** One upcoming event: opens its announcement post, with RSVP beside it (#163). */
function EventRow({ event, isClosed }: { event: CommunityEvent; isClosed: boolean }) {
  const { toggle, isPending } = useRsvp(event);
  const start = eventTimeParts(event.startTime);
  const open = event.postId ? () => router.push({ pathname: "/posts/[id]", params: { id: event.postId! } }) : undefined;
  return (
    <View className="flex-row items-center gap-3 rounded-[14px] p-2">
      <Pressable
        onPress={open}
        disabled={!open}
        accessibilityRole={open ? "link" : undefined}
        className="flex-1 flex-row items-center gap-3 active:opacity-70"
      >
        <View className="w-11 items-center rounded-[11px] bg-event py-1">
          <Text className="font-body-bold text-[10px] uppercase text-event-fg">{start.month}</Text>
          <Text className="font-display text-lg leading-5 text-event-fg">{start.day}</Text>
        </View>
        <View className="flex-1">
          <Text numberOfLines={2} className="font-body-semibold text-sm text-fg">
            {event.title}
          </Text>
          <Text className="mt-0.5 font-body text-xs text-fg-muted">
            {start.time} · {event.participantCount} going
          </Text>
        </View>
      </Pressable>
      {/* Closed (#196): no RSVPs. */}
      {!isClosed && (
        <Button
          size="sm"
          variant={event.isParticipating ? "outline" : "event"}
          icon={event.isParticipating ? CalendarCheck : undefined}
          onPress={toggle}
          disabled={isPending}
          accessibilityState={{ selected: event.isParticipating, disabled: isPending }}
          accessibilityLabel={event.isParticipating ? `Going to ${event.title}. Tap to cancel your RSVP` : `RSVP to ${event.title}`}
        >
          {event.isParticipating ? "Going" : "RSVP"}
        </Button>
      )}
    </View>
  );
}

/** Members invite people by username, like the web's About column. */
function InviteCard({ name }: { name: string }) {
  const [username, setUsername] = useState("");
  const invite = useInvite(name);
  const toast = useToast();

  function submit() {
    if (!username.trim() || invite.isPending) return;
    invite.mutate(username.trim(), {
      onSuccess: ({ message }) => {
        toast(message, "success");
        setUsername("");
      },
    });
  }

  return (
    <SectionCard title="Invite someone" icon={UserPlus}>
      <View className="flex-row gap-2">
        <Input
          className="flex-1"
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            if (invite.isError) invite.reset();
          }}
          placeholder="username"
          accessibilityLabel="Username to invite"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
          onSubmitEditing={submit}
          editable={!invite.isPending}
        />
        <Button className="h-12" loading={invite.isPending} disabled={!username.trim()} onPress={submit}>
          Invite
        </Button>
      </View>
      {invite.isError && <InlineAlert tone="danger">{errorMessage(invite.error)}</InlineAlert>}
    </SectionCard>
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
