import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isGlobalModerator } from "@/lib/services/moderation";
import { getUploadSwitchDetails } from "@/lib/services/upload-switches";
import { UploadSwitchesScreen } from "@/components/moderation/upload-switches-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Uploads" };

/** Photo and video upload switches (#331). Global moderators only. */
export default async function UploadSwitchesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!(await isGlobalModerator(session.user.id))) redirect("/");

  const switches = await getUploadSwitchDetails(session.user.id);
  return <UploadSwitchesScreen switches={switches.ok ? switches.data : []} />;
}
