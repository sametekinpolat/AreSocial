"use client";

import { useMemo, useState } from "react";
import { Bell, CalendarDays, Images, Users, Heart, MessageCircle, PenLine, Plus, Search, Settings, Shield, Sparkles } from "lucide-react";
import { ModPreview } from "./mod-preview";
import { MessagesPreview } from "./messages-preview";
import { RealtimeProvider } from "@/components/realtime-provider";
import { EditorPreview, useDemoVideoUrl } from "./editor-preview";
import { Section } from "./section";
import { SettingsPreview } from "./settings-preview";
import { CommunitiesPreview, FeedbackPreview, NotificationsPreview, PostPreview, ProfilePreview } from "./pages-preview";
import { AppShell } from "@/components/app-shell";
import { HomePageClient } from "@/components/home-page-client";
import { CommunityPageClient } from "@/components/communities/community-page-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ThemeSwitch } from "@/components/ui/mode-toggle";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { solidTone, type Tone } from "@/components/ui/tones";
import { CommunityTheme } from "@/components/community/community-theme";
import { CommunityAvatar } from "@/components/community/community-avatar";
import { VoteControl, type VoteValue } from "@/components/post/vote-control";
import { EventTicket } from "@/components/post/event-ticket";
import { COMMUNITY_SWATCHES } from "@/lib/theme/community-theme";
import { cn } from "@/lib/utils";

type Posts = React.ComponentProps<typeof HomePageClient>["feed"]["items"];

const PALETTE = [
  ["Sky", "#47A0FF", "primary · links · focus"],
  ["Aqua", "#47FCFF", "highlights · gradients"],
  ["Iris", "#4A47FF", "secondary · downvote"],
  ["Coral", "#FF4A47", "energy · upvote · alerts"],
  ["Zest", "#FCFF47", "events · celebration"],
] as const;

const TEXT_SURFACES = [
  { name: "Page", className: "bg-canvas" },
  { name: "Card", className: "bg-surface" },
  { name: "Form field", className: "bg-surface-2" },
  { name: "Hovered field", className: "bg-surface-3" },
  { name: "Soft tint", className: "bg-tint-soft" },
  { name: "Softer tint", className: "bg-tint-softer" },
] as const;

export function StyleguideClient({ posts: mockPosts }: { posts: Posts }) {
  const [tab, setTab] = useState<"editor" | "feed" | "kit" | "community" | "mod" | "communities" | "profile" | "settings" | "post" | "notifications" | "messages" | "feedback">("kit");
  const [vote, setVote] = useState<VoteValue | null>(null);
  const [community, setCommunity] = useState<string>(COMMUNITY_SWATCHES[2]);

  // Mock video posts play a clip recorded in the browser.
  const demoVideoUrl = useDemoVideoUrl();
  const posts = useMemo(
    () =>
      mockPosts.map((post) =>
        post.media?.kind === "video" && demoVideoUrl
          ? { ...post, media: { ...post.media, video: { ...post.media.video, url: demoVideoUrl } } }
          : post
      ),
    [mockPosts, demoVideoUrl]
  );
  const homeFeed = useMemo(() => ({ items: posts, nextCursor: null }), [posts]);
  const communityFeed = useMemo(
    () => ({
      items: posts.map((p, i) => ({ ...p, isPinned: i === 1, flair: i === 1 ? { id: "flair-guide", name: "Guide", colorHex: "#A66BFF" } : null })),
      nextCursor: null,
    }),
    [posts]
  );

  return (
    <RealtimeProvider initial={{ messages: 2, notifications: 3 }} enabled={false}>
    <AppShell
      userCommunities={[{ name: "runners" }, { name: "webdev" }, { name: "foodies" }, { name: "photography" }]}
    >
      <div className="mx-auto max-w-[1080px] px-3 pt-4 sm:px-6 md:pt-8">
        <SegmentedControl
          aria-label="Styleguide view"
          value={tab}
          onChange={setTab}
          options={[
            { value: "kit", label: "Components", icon: Sparkles },
            { value: "editor", label: "Post editor", icon: PenLine },
            { value: "feed", label: "Feed preview", icon: CalendarDays },
            { value: "community", label: "Community page", icon: Users },
            { value: "mod", label: "Mod tools", icon: Shield },
            { value: "communities", label: "Communities", icon: Users },
            { value: "profile", label: "Profile", icon: Heart },
            { value: "settings", label: "Settings", icon: Settings },
            { value: "post", label: "Post page", icon: MessageCircle },
            { value: "notifications", label: "Notifications", icon: Bell },
            { value: "messages", label: "Messages", icon: MessageCircle },
            { value: "feedback", label: "Feedback", icon: Sparkles },
          ]}
        />
      </div>

      {tab === "editor" ? (
        <EditorPreview demoVideoUrl={demoVideoUrl} />
      ) : tab === "feedback" ? (
        <FeedbackPreview />
      ) : tab === "notifications" ? (
        <NotificationsPreview />
      ) : tab === "messages" ? (
        <MessagesPreview />
      ) : tab === "post" ? (
        <PostPreview post={posts[0]} />
      ) : tab === "communities" ? (
        <CommunitiesPreview />
      ) : tab === "settings" ? (
        <SettingsPreview />
      ) : tab === "profile" ? (
        <ProfilePreview posts={posts} />
      ) : tab === "mod" ? (
        <ModPreview />
      ) : tab === "community" ? (
        <CommunityPageClient
          community={{
            id: "c1",
            name: "runners",
            description: "Early birds, trail lovers and coffee after every run. All paces welcome.",
            isNsfw: false,
            ownerId: "u1",
            memberCount: 1240,
            isClosed: false,
            createdAt: new Date(Date.UTC(2025, 2, 1)).toISOString(),
            rules: [
              { id: "r1", title: "Be kind to every pace", description: "Nobody gets left behind. Encourage, don't judge.", displayOrder: 1 },
              { id: "r2", title: "Share routes responsibly", description: "Don't post private addresses or people's live locations.", displayOrder: 2 },
              { id: "r3", title: "No spam or ads", description: null, displayOrder: 3 },
            ],
            flairs: [
              { id: "flair-guide", name: "Guide", colorHex: "#A66BFF" },
              { id: "flair-meetup", name: "Meetup", colorHex: null },
              { id: "flair-question", name: "Question", colorHex: "#08B785" },
            ],
            flairRequired: false,
          }}
          feed={communityFeed}
          moderators={[
            { userId: "u1", handle: "deniz.k", image: null },
            { userId: "u4", handle: "selin", image: null },
          ]}
          events={posts.filter((p) => p.event).map((p) => ({ ...p.event!, asOf: p.asOf, title: p.title, description: null, postId: p.id }))}
          isMember={false}
          isBanned={false}
          canManageSettings={false}
          canManagePosts={false}
          hasModerationAccess={false}
          currentSort="new"
          currentFlair={null}
          currentUserId={null}
        />
      ) : tab === "feed" ? (
        <HomePageClient sort="new" feed={homeFeed} upcoming={posts.filter((p) => p.event).slice(0, 4)} joinedCommunities={[]} />
      ) : (
        <div className="mx-auto max-w-[760px] space-y-12 px-4 py-8 sm:px-6">
          <header className="space-y-2">
            <p className="text-sm font-semibold text-tint-text">AreSocial design system</p>
            <h1 className="text-4xl font-bold md:text-5xl">
              Loud colours, <span className="text-spectrum">calm reading.</span>
            </h1>
            <p className="max-w-prose text-fg-muted">
              Every colour goes through semantic tokens, so light and dark mode and
              per-community themes come from the same components.
            </p>
            <ThemeSwitch className="mt-4 max-w-xs" />
          </header>

          <Section title="Brand palette">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {PALETTE.map(([name, hex, role]) => (
                <div key={name} className="overflow-hidden rounded-card border border-line bg-surface">
                  <div className="h-20" style={{ background: hex }} />
                  <div className="p-3">
                    <p className="font-display font-bold">{name}</p>
                    <p className="font-mono text-xs text-fg-muted">{hex}</p>
                    <p className="mt-1 text-xs text-fg-muted">{role}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="h-3 rounded-full bg-spectrum" />
            <div className="h-3 rounded-full bg-sunset" />
          </Section>

          <Section title="Typography">
            <div className="space-y-2">
              <p className="font-display text-5xl font-extrabold tracking-tight">Bricolage Grotesque</p>
              <p className="font-display text-2xl font-semibold">Display: headings, numbers, logo</p>
              <p className="text-lg">Figtree body: friendly and readable at small sizes. Türkçe: ğüşıöç İĞÜŞÖÇ</p>
              <p className="text-sm text-fg-muted">Muted secondary text for metadata and hints.</p>
            </div>
            {/* The text colours on each background (#363). */}
            <div className="grid gap-3 sm:grid-cols-3">
              {TEXT_SURFACES.map(({ name, className }) => (
                <div key={name} className={cn("rounded-control border border-line p-3 text-sm", className)}>
                  <p className="font-semibold">{name}</p>
                  <p className="text-fg-muted">Muted text</p>
                  <p className="text-fg-subtle">Subtle text</p>
                  <p className="text-tint-text">Tinted text</p>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Buttons">
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="accent">Accent</Button>
              <Button variant="event"><CalendarDays /> RSVP</Button>
              <Button variant="soft">Soft</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Delete</Button>
              <Button variant="link">Link</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="xs">Extra small</Button>
              <Button size="sm">Small</Button>
              <Button>Medium</Button>
              <Button size="lg"><Plus /> Large</Button>
              <Button size="icon" variant="soft" aria-label="Search"><Search /></Button>
              <Button size="icon" variant="ghost" aria-label="Alerts"><Bell /></Button>
              <Button disabled>Disabled</Button>
            </div>
          </Section>

          <Section title="Fields">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sg-name">Username</Label>
                <Input id="sg-name" placeholder="your_handle" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sg-err">With error</Label>
                <Input id="sg-err" aria-invalid defaultValue="taken_name" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="sg-bio">Bio</Label>
                <Textarea id="sg-bio" placeholder="Tell people what you're into…" />
              </div>
              <Checkbox
                id="sg-terms"
                className="sm:col-span-2"
                defaultChecked
                label={<>I agree to the <a href="#sg-terms">Terms of Service</a></>}
              />
            </div>
          </Section>

          <Section title="Chips, avatars and votes">
            <div className="flex flex-wrap gap-2">
              <Chip>Neutral</Chip>
              <Chip tone="tint">Tint</Chip>
              <Chip tone="solid">Solid</Chip>
              <Chip tone="up"><Heart /> Hot</Chip>
              <Chip tone="down">Iris</Chip>
              <Chip tone="event"><CalendarDays /> Event</Chip>
              <Chip tone="success">Approved</Chip>
              <Chip tone="warning">Pending</Chip>
              <Chip tone="danger">Removed</Chip>
              <Chip color="#A66BFF">Custom flair</Chip>
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(solidTone) as Tone[]).map((tone) => (
                <ToggleChip key={tone} pressed tone={tone}>{`Solid ${tone}`}</ToggleChip>
              ))}
            </div>
            <div className="relative h-24 overflow-hidden rounded-control bg-spectrum">
              <Chip tone="overlay" className="absolute right-3 top-3"><Images /> 2/5</Chip>
              <p className="absolute bottom-3 left-3 text-xs font-semibold text-tint-fg">Overlay chip: badges on photos, video and link previews</p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Avatar name="deniz.k" size="xs" />
              <Avatar name="mira" size="sm" />
              <Avatar name="can_eats" size="md" />
              <Avatar name="Selin Yılmaz" size="lg" />
              <Avatar name="aresocial" size="xl" />
              {/* No such file: a photo that can't be loaded shows the initials. */}
              <Avatar name="broken photo" src="/styleguide/no-such-photo.webp" size="lg" />
              <CommunityAvatar name="runners" size="lg" />
              <CommunityAvatar name="webdev" size="lg" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <VoteControl
                score={42 + (vote ?? 0)}
                myVote={vote}
                onVote={(v) => setVote((p) => (p === v ? null : v))}
              />
              <VoteControl score={7} myVote={null} onVote={() => {}} size="sm" />
              <VoteControl score={-3} myVote={-1} onVote={() => {}} orientation="vertical" size="sm" />
            </div>
          </Section>

          <Section title="Event ticket">
            <EventTicket
              startTime={new Date(Date.UTC(2026, 11, 19, 16, 0)).toISOString()}
              endTime={new Date(Date.UTC(2026, 11, 19, 19, 0)).toISOString()}
              participantCount={41}
              isParticipating={false}
              onRsvp={() => {}}
            />
          </Section>

          <Section title="Community theming">
            <p className="text-fg-muted">
              Moderators will choose a colour, and everything inside the community follows it.
              Pick one to preview:
            </p>
            <div className="flex flex-wrap gap-2">
              {COMMUNITY_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  aria-label={`Use ${hex}`}
                  onClick={() => setCommunity(hex)}
                  className="size-9 rounded-full ring-offset-2 ring-offset-canvas transition-transform hover:scale-110 data-[on=true]:ring-2 data-[on=true]:ring-fg"
                  data-on={community === hex}
                  style={{ background: hex }}
                />
              ))}
            </div>
            <CommunityTheme name="runners" color={community}>
              <Card>
                <div className="relative -mt-5 h-28 bg-tint">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,white_0,transparent_40%)] opacity-30" />
                </div>
                <CardHeader className="-mt-12">
                  <CommunityAvatar name="runners" color={community} size="xl" className="ring-4 ring-surface" />
                  <CardTitle className="pt-2 text-2xl">c/runners</CardTitle>
                  <CardDescription>Early birds, trail lovers and coffee after every run.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Chip tone="tint">1.2k members</Chip>
                  <Chip tone="solid">Weekly runs</Chip>
                  <Chip tone="event"><CalendarDays /> 3 events</Chip>
                </CardContent>
                <CardFooter>
                  <Button>Join community</Button>
                  <Button variant="soft">Rules</Button>
                </CardFooter>
              </Card>
            </CommunityTheme>
          </Section>

          <Section title="Loading and empty states">
            <div className="space-y-3 rounded-card border border-line bg-surface p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-3 w-1/5" />
                </div>
              </div>
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-4 w-full" />
            </div>
            <EmptyState
              icon={<Sparkles />}
              title="It's quiet in here"
              description="Join a few communities or be the first to start a conversation."
              action={<Button>Explore communities</Button>}
            />
          </Section>
        </div>
      )}
    </AppShell>
    </RealtimeProvider>
  );
}
