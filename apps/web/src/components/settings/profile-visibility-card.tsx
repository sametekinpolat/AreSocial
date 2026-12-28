"use client";

import { useState } from "react";
import { EyeOff } from "lucide-react";
import {
  PROFILE_PRIVACY_KEYS,
  PROFILE_PRIVACY_LABELS,
  type ProfilePrivacy,
  type ProfilePrivacyKey,
} from "@aresocial/shared/validations/profile-privacy";
import { setProfilePrivacyAction } from "@/actions/settings";
import { callAction } from "@/lib/call-action";
import { SectionCard } from "@/components/ui/section-card";
import { SwitchCard } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";

/**
 * Settings → Privacy → Profile visibility (#317). Each switch saves on its
 * own. Hidden lists still show to you and to global moderators.
 */
export function ProfileVisibilityCard({ value: initial }: { value: ProfilePrivacy }) {
  const [value, setValue] = useState(initial);
  const [pending, send] = useSend();

  const toggle = (key: ProfilePrivacyKey, next: boolean) => {
    if (pending) return;
    setValue((v) => ({ ...v, [key]: next }));
    send(async () => {
      const result = await callAction(() => setProfilePrivacyAction({ [key]: next }));
      if (result.error) {
        setValue((v) => ({ ...v, [key]: !next }));
        toast.error(result.error);
        return;
      }
      toast.success("Saved");
    });
  };

  return (
    <SectionCard
      icon={<EyeOff />}
      title="Profile visibility"
      description="Choose what others see on your profile. You and global moderators can still see everything."
    >
      <div className="space-y-2">
        {PROFILE_PRIVACY_KEYS.map((key) => (
          <SwitchCard
            key={key}
            label={PROFILE_PRIVACY_LABELS[key].label}
            hint={PROFILE_PRIVACY_LABELS[key].hint}
            checked={value[key]}
            onCheckedChange={(next) => toggle(key, next)}
            disabled={pending}
          />
        ))}
      </div>
    </SectionCard>
  );
}
