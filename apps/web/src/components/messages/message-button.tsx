"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { MessageEligibility } from "@aresocial/shared/api";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * "Message" on a profile (#340). Opens the conversation you already have,
 * or a new one. When you can't message them it looks disabled, and tapping
 * it says why: a popover rather than a hover tooltip, so it works on phones.
 */
export function MessageButton({ userId, eligibility }: { userId: string; eligibility: MessageEligibility }) {
  if (eligibility.allowed || eligibility.conversationId) {
    const href = eligibility.conversationId ? `/messages/${eligibility.conversationId}` : `/messages/new?to=${userId}`;
    return (
      <Button asChild variant="outline" size="sm">
        {/* Preloading a conversation would load the whole inbox too (#486). */}
        <Link href={href} prefetch={false}>
          <MessageCircle /> Message
        </Link>
      </Button>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-disabled className="cursor-not-allowed opacity-60">
          <MessageCircle /> Message
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-3 text-sm">
        {eligibility.reason ?? "You can't message this person."}
      </PopoverContent>
    </Popover>
  );
}
