import { notFound } from "next/navigation";
import { StyleguideClient } from "./styleguide-client";

export const metadata = { title: "Styleguide" };

/** Dev-only design-system playground. Not available in production builds. */
function buildMockPosts() {
  const now = Date.now();
  const hour = 3_600_000;
  const iso = (offset: number) => new Date(now + offset).toISOString();

  const posts = [
    {
      id: "p1",
      title: "Who's up for a sunrise run along the coast this Saturday?",
      body: "We meet at the **pier** at 6:30. All paces welcome — coffee after! ☕",
      createdAt: iso(-2 * hour),
      upvotes: 48,
      downvotes: 3,
      myVote: 1 as const,
      commentCount: 12,
      communityName: "runners",
      authorName: "Deniz",
      authorHandle: "deniz.k",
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
      id: "p2",
      title: "I built a tiny synth in the browser with the Web Audio API",
      body: "It's around 200 lines. Source and a demo are in the comments, and feedback is welcome.",
      createdAt: iso(-5 * hour),
      upvotes: 1320,
      downvotes: 40,
      myVote: null,
      commentCount: 214,
      communityName: "webdev",
      authorName: "Mira",
      authorHandle: "mira",
      authorId: "u2",
      event: null,
    },
    {
      id: "p3",
      title: "Unpopular opinion: pineapple belongs on pizza",
      body: null,
      createdAt: iso(-26 * hour),
      upvotes: 7,
      downvotes: 19,
      myVote: -1 as const,
      commentCount: 88,
      communityName: "foodies",
      authorName: "Can",
      authorHandle: "can_eats",
      authorId: "u3",
      event: null,
    },
  ];
  return posts;
}

export default function StyleguidePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <StyleguideClient posts={buildMockPosts()} />;
}
