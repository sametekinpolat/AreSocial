import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { UserX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { UserProfileClient } from "@/components/user-profile-client";
import { isBlockedBy } from "@/lib/services/blocks";
import { findProfileUser, getUserProfile } from "@/lib/services/users";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { username } = await params;
  return { title: `u/${username}` };
}

export default async function UserProfilePage({ params }: { params: Params }) {
  const { username } = await params;

  // Look the user up before reading the session: calling notFound() after
  // auth() leaves the streamed response hanging in dev (React "already
  // flushed boundaries" error), so keep the cheap existence check first.
  const user = await findProfileUser(username);
  if (!user) notFound();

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

  const profile = await getUserProfile(user, viewerId);

  return <UserProfileClient {...profile} />;
}
