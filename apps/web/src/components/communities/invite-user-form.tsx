"use client";

import { HandleInput } from "@/components/ui/handle-input";
import { normalizeUsername } from "@/lib/username";
import { toast } from "@/components/ui/toast";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ActionAlert } from "@/components/ui/inline-alert";
import { useFormMessage } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { UserPlus } from "lucide-react";
import { sendInviteAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";

type InviteUserFormProps = {
  communityId: string;
  communityName: string;
};

export function InviteUserForm({ communityId, communityName }: InviteUserFormProps) {
  const [isPending, send] = useSend();
  const [inviteeUsername, setInviteeUsername] = useState("");
  const [message, setMessage] = useFormMessage("Your invite wasn't sent.");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    const formData = new FormData();
    formData.set("communityId", communityId);
    formData.set("communityName", communityName);
    formData.set("inviteeUsername", normalizeUsername(inviteeUsername));

    send(async () => {
      const result = await callAction(() => sendInviteAction(formData));
      if ("requestFailed" in result) return setMessage({ type: "error", text: result.error });
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      toast.success(result.success ?? "Invite sent.");
      setInviteeUsername("");
    });
  }

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <UserPlus className="size-4 text-tint-text" /> Invite someone
      </h3>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <HandleInput
          aria-label="Username to invite"
          value={inviteeUsername}
          onChange={(e) => setInviteeUsername(e.target.value)}
          disabled={isPending}
          className="flex-1"
        />
        <Button type="submit" className="h-12 md:h-11" disabled={isPending || !inviteeUsername.trim()}>
          {isPending ? "Sending…" : "Invite"}
        </Button>
      </form>
      <ActionAlert message={message} className="mt-2" />
    </div>
  );
}
