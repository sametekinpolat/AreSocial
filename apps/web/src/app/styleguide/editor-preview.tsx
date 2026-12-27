"use client";

import { useEffect, useMemo, useState } from "react";
import { FileText, Images, Link2, PenLine, Rows3, Smartphone, SquareDashed } from "lucide-react";
import { Section } from "./section";
import { MOCK_LINK_PREVIEW_IMAGE, MOCK_PHOTOS, MOCK_PHOTO_DRAFTS, MOCK_VIDEO_POSTER, SAMPLE_DOC, doc, p, rich } from "./sample-content";
import { PostEditor } from "@/components/post/editor/post-editor";
import { PostCard } from "@/components/post/post-card";
import { RichTextContent } from "@/components/rich-text/rich-text-content";
import { LinkEmbed, PhotoCarousel, PostVideoPlayer } from "@/components/post/media/post-media";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toast";
import { EMPTY_DRAFT, draftProblem, type MediaDraft, type PostDraft } from "@/lib/post-draft";
import { normalizeHref } from "@aresocial/shared/rich-text/schema";
import type { FeedPostData, PostMedia } from "@aresocial/shared/posts";
import type { Dated } from "@/lib/dated";

/**
 * A short clip recorded from an animated canvas in the browser, so the
 * styleguide can show real video playback without shipping a video file.
 */
export function useDemoVideoUrl() {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (typeof MediaRecorder === "undefined") return;
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx || !("captureStream" in canvas)) return;

    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    let objectUrl: string | null = null;
    let cancelled = false;
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
      setUrl(objectUrl);
    };

    // Brand palette (illustration only).
    const colors = ["#47FCFF", "#47A0FF", "#4A47FF", "#FF4A47", "#FCFF47"];
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const g = ctx.createLinearGradient(0, 0, 640, 360);
      g.addColorStop(0, colors[0]);
      g.addColorStop(0.5 + 0.3 * Math.sin(t), colors[1]);
      g.addColorStop(1, colors[2]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 640, 360);
      colors.forEach((c, n) => {
        ctx.beginPath();
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.85;
        ctx.arc(80 + n * 120, 180 + Math.sin(t * 2 + n) * 90, 28, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(`AreSocial demo · ${t.toFixed(1)}s`, 24, 48);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    recorder.start();
    const timer = setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 4000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      if (recorder.state !== "inactive") recorder.stop();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  return url;
}

/** What the card will receive once the post exists (local previews stand in for uploads). */
function draftMedia(media: MediaDraft | null): PostMedia | null {
  if (!media) return null;
  if (media.kind === "link") {
    const url = normalizeHref(media.url);
    return url ? { kind: "link", url, preview: media.noPreview ? null : (media.preview ?? null) } : null;
  }
  if (media.kind === "photos") {
    return {
      kind: "photos",
      photos: media.photos.map((ph) => ({ id: ph.id, url: ph.previewUrl, alt: null, caption: ph.caption?.trim() || null, width: null, height: null })),
    };
  }
  return { kind: "video", video: { id: media.video.id, url: media.video.previewUrl, posterUrl: null } };
}

const BASE_POST: FeedPostData & Dated = {
  asOf: 0,
  id: "preview",
  title: "",
  body: null,
  content: null,
  excerpt: "",
  media: null,
  createdAt: new Date().toISOString(),
  upvotes: 1,
  downvotes: 0,
  myVote: 1,
  isSaved: false,
  commentCount: 0,
  communityName: "runners",
  authorName: "You",
  authorHandle: "you",
  authorUsername: "you",
  authorImage: null,
  authorId: "me",
  event: null,
};

type Start = "sample" | "empty" | "photos" | "link";
const STARTS: Record<Start, Partial<PostDraft>> = {
  sample: { title: "Saturday sunrise run: route and pace groups", content: SAMPLE_DOC },
  empty: {},
  photos: { title: "Golden hour from the pier", media: { kind: "photos", photos: MOCK_PHOTO_DRAFTS } },
  link: { title: "Marathon route is out", media: { kind: "link", url: "https://example.org/marathon/2027" } },
};

export function EditorPreview({ demoVideoUrl }: { demoVideoUrl: string | null }) {
  const [start, setStart] = useState<Start>("sample");
  const [draft, setDraft] = useState<PostDraft>(EMPTY_DRAFT);
  const [view, setView] = useState<"card" | "detail">("card");

  const previewPost: FeedPostData & Dated = useMemo(
    () => ({
      ...BASE_POST,
      title: draft.title || "Your title shows here",
      content: draft.content,
      body: null,
      media: draftMedia(draft.media),
    }),
    [draft]
  );

  const problem = draftProblem(draft, { uploads: true });

  const cardStates: { label: string; note: string; post: FeedPostData & Dated }[] = [
    {
      label: "Video",
      note: "Header + video. Body appears once the post is opened.",
      post: {
        ...BASE_POST,
        id: "s-video",
        title: "Trail time-lapse: 12 km in 40 seconds",
        ...rich(doc(p("Hidden in the feed, shown on the post page."))),
        media: { kind: "video", video: { id: "v", url: demoVideoUrl ?? "", posterUrl: MOCK_VIDEO_POSTER } },
      },
    },
    {
      label: "Photos",
      note: "Header + photos (up to 20). Arrows only where there is a next/previous photo.",
      post: {
        ...BASE_POST,
        id: "s-photos",
        title: "Golden hour from the pier",
        ...rich(doc(p("Hidden in the feed."))),
        media: { kind: "photos", photos: MOCK_PHOTOS },
      },
    },
    {
      label: "Single photo",
      note: "One photo: no arrows, counter or dots.",
      post: {
        ...BASE_POST,
        id: "s-photo",
        title: "Tonight's sky over the bay",
        media: { kind: "photos", photos: [MOCK_PHOTOS[3]] },
      },
    },
    {
      label: "Link with preview",
      note: "Full URL on a slightly blurred preview, a Link badge, opens in a new tab.",
      post: {
        ...BASE_POST,
        id: "s-link-preview",
        title: "CSS features that finally landed everywhere",
        ...rich(doc(p("Hidden in the feed."))),
        media: {
          kind: "link",
          url: "https://example.com/blog/css-features-baseline-2026",
          preview: { imageUrl: MOCK_LINK_PREVIEW_IMAGE, title: "CSS features that are Baseline in 2026", siteName: "example.com" },
        },
      },
    },
    {
      label: "Link without preview",
      note: "The link, then the body text.",
      post: {
        ...BASE_POST,
        id: "s-link",
        title: "City marathon route for next spring is out",
        ...rich(doc(p("No preview yet, so the body shows under the link."))),
        media: { kind: "link", url: "https://example.org/marathon/2027/route-map?lang=en", preview: null },
      },
    },
    {
      label: "Text only",
      note: "Rich text body, clamped to three lines in the feed.",
      post: { ...BASE_POST, id: "s-text", title: "Saturday sunrise run: route and pace groups", ...rich(SAMPLE_DOC) },
    },
  ];

  return (
    <div className="mx-auto max-w-[760px] space-y-12 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-tint-text">Issue #96 · Post creation</p>
        <h1 className="text-4xl font-bold md:text-5xl">
          Write it, <span className="text-spectrum">don&apos;t markdown it.</span>
        </h1>
        <p className="max-w-prose text-fg-muted">
          A Header, an optional rich text Body and one kind of media per post. Uploads are fully interactive
          here; in the app, Photo and Video stay marked <em>soon</em> until the media backend (#31) ships.
        </p>
      </header>

      <Section
        title="Composer"
        description="Focus the title and the body tools switch off. Adding one media type locks the other two."
      >
        <SegmentedControl
          aria-label="Start from"
          value={start}
          onChange={setStart}
          options={[
            { value: "sample", label: "Every format", icon: FileText },
            { value: "empty", label: "Empty", icon: SquareDashed },
            { value: "photos", label: "Photos", icon: Images },
            { value: "link", label: "Link", icon: Link2 },
          ]}
        />
        <form
          className="flex flex-col gap-3 rounded-card border border-tint-line bg-surface p-3 shadow-card ring-4 ring-tint-softer"
          onSubmit={(e) => {
            e.preventDefault();
            toast.info("Styleguide only: nothing was posted.");
          }}
        >
          <PostEditor key={start} initial={STARTS[start]} onChange={setDraft} uploadsEnabled />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-fg-muted">{problem ?? "Ready to post."}</p>
            <Button type="submit" size="sm" disabled={!!problem}>
              Post
            </Button>
          </div>
        </form>
      </Section>

      <Section title="Live preview" description="The card readers will see for the draft above, rendered by the same components as the feed.">
        <SegmentedControl
          aria-label="Preview as"
          value={view}
          onChange={setView}
          options={[
            { value: "card", label: "Feed card", icon: Rows3 },
            { value: "detail", label: "Opened post", icon: PenLine },
          ]}
        />
        <PostCard key={view} post={previewPost} variant={view} context="community" />
        <details className="rounded-control border border-line bg-surface p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Stored data</summary>
          <div className="mt-3 space-y-3">
            <p className="text-fg-muted">
              <code className="font-mono">Post.content</code> keeps the document; <code className="font-mono">Post.body</code> keeps
              plain text for search, moderation and analytics. Body length: {draft.bodyLength}.
            </p>
            <pre className="max-h-72 overflow-auto rounded-control bg-surface-2 p-3 font-mono text-xs">
              {JSON.stringify({ title: draft.title, content: draft.content, media: draft.media }, null, 2)}
            </pre>
          </div>
        </details>
      </Section>

      <Section
        title="Before uploads ship"
        description="How the app's composer looks today: Photo and Video carry a Soon badge and are disabled; Link embed works."
      >
        <div className="rounded-card border border-line bg-surface p-3 shadow-card">
          <PostEditor onChange={() => {}} titlePlaceholder="What's on your mind?" />
        </div>
      </Section>

      <Section title="Mobile sheet" description="Full-screen composer on phones: the toolbar is pinned above the keyboard and scrolls sideways.">
        <div className="mx-auto flex h-[600px] w-full max-w-[375px] flex-col overflow-hidden rounded-sheet border border-line-strong bg-surface shadow-float">
          <div className="flex h-(--topbar-h) shrink-0 items-center justify-between border-b border-line px-3">
            <Chip tone="neutral">
              <Smartphone /> 375 px
            </Chip>
            <p className="font-display text-lg font-semibold">New post</p>
            <Button size="sm">Post</Button>
          </div>
          <PostEditor layout="sheet" onChange={() => {}} titlePlaceholder="Give it a title" uploadsEnabled />
        </div>
      </Section>

      <Section title="Card states" description="Feed cards adapt to the post's media; open a card to see its body.">
        <div className="space-y-6">
          {cardStates.map(({ label, note, post }) => (
            <div key={post.id} className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <Chip tone="tint">{label}</Chip>
                <p className="text-sm text-fg-muted">{note}</p>
              </div>
              <PostCard post={post} context="community" />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Rich text" description="Every format, as readers see it on the post page. Click the spoiler to reveal it.">
        <div className="rounded-card border border-line bg-surface p-5 shadow-card">
          <RichTextContent doc={SAMPLE_DOC} className="text-[15px] sm:text-base" />
        </div>
        <p className="text-sm font-semibold text-fg-muted">Feed preview (inline, three lines)</p>
        <div className="rounded-card border border-line bg-surface p-5 shadow-card">
          <RichTextContent doc={SAMPLE_DOC} preview className="line-clamp-3 text-[15px] text-fg-muted" />
        </div>
      </Section>

      <Section title="Media pieces" description="The building blocks the cards use.">
        <div className="grid gap-4 sm:grid-cols-2">
          <PhotoCarousel photos={MOCK_PHOTOS.slice(1, 4)} />
          {demoVideoUrl ? (
            <PostVideoPlayer video={{ id: "v", url: demoVideoUrl, posterUrl: null }} />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-control border border-line bg-surface-2 text-sm text-fg-muted">
              Recording demo clip…
            </div>
          )}
          <LinkEmbed
            url="https://example.com/blog/css-features-baseline-2026"
            preview={{ imageUrl: MOCK_LINK_PREVIEW_IMAGE, title: "CSS features that are Baseline in 2026", siteName: "example.com" }}
          />
          <LinkEmbed url="https://example.org/marathon/2027/route-map?lang=en" preview={null} />
        </div>
      </Section>
    </div>
  );
}
