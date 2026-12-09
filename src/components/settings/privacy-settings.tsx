import { ShieldBan, UserX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";

/** Placeholder until blocking ships (tracked in its own issue). */
export function PrivacySettings() {
  return (
    <SectionCard icon={<ShieldBan />} title="Blocked users" description="People you block can't interact with you.">
      <EmptyState
        size="sm"
        icon={<UserX />}
        title="Blocking is on its way"
        description="Soon you'll be able to block people and manage your list right here."
      />
    </SectionCard>
  );
}
