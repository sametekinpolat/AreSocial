"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { WHO_CAN_MESSAGE, WHO_CAN_MESSAGE_LABELS, type WhoCanMessage } from "@aresocial/shared/validations/messages";
import { setWhoCanMessageAction } from "@/actions/messages";
import { callAction } from "@/lib/call-action";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { SectionCard } from "@/components/ui/section-card";
import { toast } from "@/components/ui/toast";
import { useSend } from "@/hooks/use-send";
import { cn } from "@/lib/utils";

/**
 * Settings → Privacy → Who can message me (#340). Saves on pick. People you
 * already have a conversation with can always reply, whatever you choose.
 */
export function WhoCanMessageCard({ value: initial }: { value: WhoCanMessage }) {
  const [value, setValue] = useState(initial);
  const [pending, send] = useSend();

  const pick = (next: WhoCanMessage) => {
    if (next === value || pending) return;
    const previous = value;
    setValue(next);
    send(async () => {
      const result = await callAction(() => setWhoCanMessageAction(next));
      if (!result.ok) {
        setValue(previous);
        toast.error(result.error);
        return;
      }
      toast.success("Saved");
    });
  };

  return (
    <SectionCard
      icon={<MessageCircle />}
      title="Who can message me"
      description="Who can start a new conversation with you. People you already talk with can always reply."
    >
      {/* Not disabled while it saves: that would drop the focus. `pick` waits instead. */}
      <RadioGroup
        confirm
        aria-label="Who can message me"
        aria-busy={pending}
        value={value}
        onValueChange={pick}
        className="space-y-2"
      >
        {WHO_CAN_MESSAGE.map((option) => {
          const checked = option === value;
          const { label, hint } = WHO_CAN_MESSAGE_LABELS[option];
          return (
            <RadioGroupItem
              key={option}
              value={option}
              className={cn(
                "block w-full rounded-control border px-3 py-2.5 text-left transition-colors",
                pending && "cursor-wait",
                checked ? "border-tint bg-surface ring-2 ring-tint-line" : "border-line bg-surface hover:border-line-strong"
              )}
            >
              <span className="block text-sm font-semibold">{label}</span>
              <span className="block text-xs text-fg-subtle">{hint}</span>
            </RadioGroupItem>
          );
        })}
      </RadioGroup>
    </SectionCard>
  );
}
