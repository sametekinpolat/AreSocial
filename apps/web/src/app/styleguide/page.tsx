import { notFound } from "next/navigation";
import { StyleguideClient } from "./styleguide-client";
import type { FeedPostData } from "@aresocial/shared/posts";
import type { Dated } from "@/lib/dated";
import {
  MOCK_LINK_PREVIEW_IMAGE,
  MOCK_PHOTOS,
  MOCK_VIDEO_POSTER,
  a,
  b,
  doc,
  p,
  rich,
  spoiler,
  ul,
} from "./sample-content";

export const metadata = { title: "Styleguide" };

/** Dev-only design-system playground. Not available in production builds. */
function buildMockPosts(): (FeedPostData & Dated)[] {
  const now = Date.now();
  const hour = 3_600_000;
  const iso = (offset: number) => new Date(now + offset).toISOString();
  const base = { asOf: now, upvotes: 0, downvotes: 0, myVote: null, isSaved: false, commentCount: 0, event: null, media: null, excerpt: "" } as const;

  return [
    {
      ...base,
      id: "p1",
      title: "Who's up for a sunrise run along the coast this Saturday?",
      ...rich(doc(p("We meet at the ", b("pier"), " at 6:30. All paces welcome, coffee after! ☕"))),
      createdAt: iso(-2 * hour),
      upvotes: 48,
      downvotes: 3,
      myVote: 1,
      commentCount: 12,
      communityName: "runners",
      authorName: "Deniz",
      authorHandle: "deniz.k",
      authorUsername: "deniz.k",
      authorImage: null,
      authorId: "u1",
      event: {
        id: "e1",
        startTime: iso(52 * hour),
        endTime: iso(54 * hour),
        participantCount: 23,
        isParticipating: false,
      },
    },
    {
      ...base,
      id: "p4",
      title: "Golden hour from the pier this morning",
      ...rich(doc(p("Shot on a phone, no edits. The fourth one is my favourite."))),
      media: { kind: "photos", photos: MOCK_PHOTOS },
      createdAt: iso(-3 * hour),
      upvotes: 640,
      downvotes: 8,
      commentCount: 41,
      communityName: "photography",
      authorName: "Selin",
      authorHandle: "selin",
      authorUsername: "selin",
      authorImage: null,
      authorId: "u4",
    },
    {
      ...base,
      id: "p2",
      title: "I built a tiny synth in the browser with the Web Audio API",
      ...rich(
        doc(
          p("It's around 200 lines. ", a("Source and a demo", "https://example.com/synth"), " are up, feedback welcome."),
          ul(["Two oscillators"], ["A filter you can ", spoiler("abuse"), " freely"])
        )
      ),
      createdAt: iso(-5 * hour),
      upvotes: 1320,
      downvotes: 40,
      commentCount: 214,
      communityName: "webdev",
      authorName: "Mira",
      authorHandle: "mira",
      authorUsername: "mira",
      authorImage: null,
      authorId: "u2",
    },
    {
      ...base,
      id: "p5",
      title: "Trail time-lapse: 12 km in 40 seconds",
      ...rich(doc(p("Strapped the camera to my pack. Watch for the fox at 0:21."))),
      // The styleguide swaps in a video recorded in the browser (no file needed).
      media: { kind: "video", video: { id: "v1", url: "", posterUrl: MOCK_VIDEO_POSTER } },
      createdAt: iso(-8 * hour),
      upvotes: 212,
      downvotes: 4,
      commentCount: 19,
      communityName: "runners",
      authorName: "Can",
      authorHandle: "can_eats",
      authorUsername: "can_eats",
      authorImage: null,
      authorId: "u3",
    },
    {
      ...base,
      id: "p6",
      title: "The CSS features that finally landed everywhere this year",
      ...rich(doc(p("Good roundup. Container queries alone changed how I build cards."))),
      media: {
        kind: "link",
        url: "https://example.com/blog/css-features-baseline-2026",
        preview: { imageUrl: MOCK_LINK_PREVIEW_IMAGE, title: "CSS features that are Baseline in 2026", siteName: "example.com" },
      },
      createdAt: iso(-12 * hour),
      upvotes: 388,
      downvotes: 12,
      commentCount: 57,
      communityName: "webdev",
      authorName: "Mira",
      authorHandle: "mira",
      authorUsername: "mira",
      authorImage: null,
      authorId: "u2",
    },
    {
      ...base,
      id: "p7",
      title: "City marathon route for next spring is out",
      ...rich(doc(p("No preview for this one, so the body shows under the link. Hills at km 30 again…"))),
      media: { kind: "link", url: "https://example.org/marathon/2027/route-map?lang=en", preview: null },
      createdAt: iso(-20 * hour),
      upvotes: 95,
      downvotes: 2,
      commentCount: 23,
      communityName: "runners",
      authorName: "Deniz",
      authorHandle: "deniz.k",
      authorUsername: "deniz.k",
      authorImage: null,
      authorId: "u1",
    },
    {
      ...base,
      id: "p3",
      title: "Unpopular opinion: pineapple belongs on pizza",
      body: null,
      content: null,
      createdAt: iso(-26 * hour),
      upvotes: 7,
      downvotes: 19,
      myVote: -1,
      commentCount: 88,
      communityName: "foodies",
      authorName: "Can",
      authorHandle: "can_eats",
      authorUsername: "can_eats",
      authorImage: null,
      authorId: "u3",
    },
  ];
}

export default function StyleguidePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StyleguideClient posts={buildMockPosts()} />;
}
