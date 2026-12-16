import { prisma } from "@/lib/prisma";
import { createCommunity } from "@/lib/services/communities";
import { createPost } from "@/lib/services/posts";
import { setFallbackOrigin, SYSTEM_ORIGIN } from "@/lib/origin";

// Seeded posts and communities get a ContentOrigin row like any other (#267).
setFallbackOrigin(SYSTEM_ORIGIN);

/**
 * Demo content for staging (#249): a few communities with posts, so testers
 * don't land on an empty app. Run from the deploy workflow ("seed demo"), or
 * `pnpm --filter @aresocial/web seed:demo`.
 *
 * Safe to run twice: it stops when the demo accounts already exist. The demo
 * accounts have no password and can't sign in; they only author content.
 */

const DEMO_DOMAIN = "demo.aresocial.invalid";

const PEOPLE = [
  { username: "deniz_demo", name: "Deniz Demo" },
  { username: "elif_demo", name: "Elif Demo" },
  { username: "kerem_demo", name: "Kerem Demo" },
] as const;

type Person = (typeof PEOPLE)[number]["username"];

const COMMUNITIES: {
  name: string;
  description: string;
  owner: Person;
  posts: { by: Person; title: string; body: string }[];
}[] = [
  {
    name: "campus_life",
    description: "Everyday life on campus: events, food, study spots.",
    owner: "deniz_demo",
    posts: [
      {
        by: "deniz_demo",
        title: "Welcome to the AreSocial beta",
        body: "This is demo content on the staging server. Post, comment and vote freely; the data here may be reset.",
      },
      { by: "elif_demo", title: "Best quiet place to study?", body: "The library is full during finals. Where do you go?" },
      { by: "kerem_demo", title: "Club fair next week", body: "Stands open at 10:00 in the main hall. Bring friends." },
    ],
  },
  {
    name: "study_group",
    description: "Find people to study with and share notes.",
    owner: "elif_demo",
    posts: [
      { by: "elif_demo", title: "Algorithms study group", body: "Meeting Thursdays at 18:00. Everyone welcome." },
      { by: "deniz_demo", title: "Sharing my statistics notes", body: "Summaries of the first five weeks. Corrections welcome." },
    ],
  },
  {
    name: "beta_feedback",
    description: "Tell us what works, what breaks and what you miss.",
    owner: "kerem_demo",
    posts: [
      {
        by: "kerem_demo",
        title: "How to report a bug",
        body: "Say what you did, what you expected and what happened. The build number is under Settings (web) or the account menu (app).",
      },
    ],
  },
];

async function main() {
  const existing = await prisma.user.count({ where: { email: { endsWith: `@${DEMO_DOMAIN}` } } });
  if (existing > 0) {
    console.log("Demo content already exists. Nothing changed.");
    return;
  }

  const ids = {} as Record<Person, string>;
  for (const person of PEOPLE) {
    const user = await prisma.user.create({
      data: { ...person, email: `${person.username}@${DEMO_DOMAIN}`, emailVerified: new Date() },
      select: { id: true },
    });
    ids[person.username] = user.id;
  }

  for (const community of COMMUNITIES) {
    const created = await createCommunity(ids[community.owner], {
      name: community.name,
      description: community.description,
      isNsfw: false,
    });
    if (!created.ok) throw new Error(`${community.name}: ${created.error}`);
    const { id: communityId } = await prisma.community.findUniqueOrThrow({
      where: { name: community.name },
      select: { id: true },
    });

    // Everyone joins every demo community, so they can post there.
    await prisma.communityMember.createMany({
      data: PEOPLE.map((p) => ({ userId: ids[p.username], communityId })),
      skipDuplicates: true,
    });

    for (const post of community.posts) {
      const result = await createPost(ids[post.by], { title: post.title, body: post.body, communityId });
      if (!result.ok) throw new Error(`${community.name} / ${post.title}: ${result.error}`);
    }
  }

  console.log(`Created ${PEOPLE.length} demo accounts and ${COMMUNITIES.length} communities.`);
}

main()
  .then(() => prisma.$disconnect())
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
