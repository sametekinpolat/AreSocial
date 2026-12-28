import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { UserX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { UserProfileClient } from "@/components/user-profile-client";
import { canMessage } from "@/lib/services/messages";
import { isBlockedBy } from "@/lib/services/blocks";
import { dated, readDated } from "@/lib/dated";
import { findProfileUser, getUserProfile } from "@/lib/services/users";
import { getHeldBadges, listActiveBadges } from "@/lib/services/badges";
import type { BadgeAdmin } from "@/components/badges/profile-badges";
import { ACCOUNT_BEING_DELETED } from "@aresocial/shared/validations/account-deletion";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string }>;

// Shared by the metadata and the page: one query per request.
const findUser = cache(findProfileUser);

/** "u/ada · AreSocial", and a link preview with the display name and avatar (#143). */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const user = await findUser((await params).username);
  if (!user?.username) return { title: "User not found" };
  if (user.deletionScheduledAt) return { title: `u/${user.username}`, robots: { index: false } };
  const title = `u/${user.username}`;
  const description = user.name ? `${user.name} on AreSocial` : "On AreSocial";
  const images = user.image ? [{ url: user.image, alt: title }] : undefined;
  return {
    title,
    description,
    openGraph: { type: "profile", siteName: "AreSocial", title, description, username: user.username, images },
    twitter: { card: "summary", title, description, images: user.image ? [user.image] : undefined },
  };
}

export default async function UserProfilePage({ params }: { params: Params }) {
  const { username } = await params;

  // Look the user up before reading the session: calling notFound() after
  // auth() leaves the streamed response hanging in dev (React "already
  // flushed boundaries" error), so keep the cheap existence check first.
  const user = await findUser(username);
  if (!user) notFound();

  // Waiting for deletion (#144): a placeholder, nothing about them.
  if (user.deletionScheduledAt) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-3 py-10 md:px-6">
        <EmptyState icon={<UserX />} title={ACCOUNT_BEING_DELETED} />
      </div>
    );
  }

  const session = await auth();
  const viewerId = session?.user?.id ?? null;

  // Someone who blocked the viewer shows nothing about themselves (#89).
  if (await isBlockedBy(viewerId, user.id)) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-3 py-10 md:px-6">
        <EmptyState icon={<UserX />} title="This account isn't available" />
      </div>
    );
  }

  const [{ value: profile, asOf }, badgeAdmin, messaging] = await Promise.all([
    readDated(() => getUserProfile(user, viewerId)),
    getBadgeAdmin(viewerId, user.id),
    // The Message button (#340): whether you can, and why not.
    viewerId && viewerId !== user.id ? canMessage(viewerId, user.id) : null,
  ]);

  return (
    <UserProfileClient
      {...profile}
      posts={{ ...profile.posts, items: dated(profile.posts.items, asOf) }}
      comments={{ ...profile.comments, items: dated(profile.comments.items, asOf) }}
      badgeAdmin={badgeAdmin}
      messaging={messaging}
    />
  );
}

/** Assign and revoke controls for global moderators (#138); `null` for everyone else. */
async function getBadgeAdmin(viewerId: string | null, userId: string): Promise<BadgeAdmin | null> {
  if (!viewerId) return null;
  const held = await getHeldBadges(viewerId, userId);
  if (!held.ok) return null;
  const assignable = (await listActiveBadges()).filter((b): b is typeof b & { id: string } => b.id !== null);
  return { held: held.data, assignable };
}
