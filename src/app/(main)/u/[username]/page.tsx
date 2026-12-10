import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { UserProfileClient } from "@/components/user-profile-client";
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
  const profile = await getUserProfile(user, session?.user?.id ?? null);

  return <UserProfileClient {...profile} />;
}
