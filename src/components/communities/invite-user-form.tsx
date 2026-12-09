"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus } from "lucide-react";
import { sendInviteAction } from "@/actions/communities";

type InviteUserFormProps = {
  communityId: string;
  communityName: string;
};

export function InviteUserForm({ communityId, communityName }: InviteUserFormProps) {
  const [isPending, startTransition] = useTransition();
  const [inviteeUsername, setInviteeUsername] = useState("");
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    const formData = new FormData();
    formData.set("communityId", communityId);
    formData.set("communityName", communityName);
    formData.set("inviteeUsername", inviteeUsername);

    startTransition(async () => {
      const result = await sendInviteAction(formData);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({ type: "success", text: result.success ?? "Invite sent." });
      setInviteeUsername("");
    });
  }

  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <UserPlus className="size-4 text-tint-text" /> Invite someone
      </h3>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input
          value={inviteeUsername}
          onChange={(e) => setInviteeUsername(e.target.value)}
          placeholder="Username"
          disabled={isPending}
          className="flex-1"
        />
        <Button type="submit" className="h-12 md:h-11" disabled={isPending || !inviteeUsername.trim()}>
          {isPending ? "Sending…" : "Invite"}
        </Button>
      </form>
      {message && (
        <p role={message.type === "error" ? "alert" : "status"} className={`mt-2 rounded-control px-3 py-2 text-sm font-medium ${message.type === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-success"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
