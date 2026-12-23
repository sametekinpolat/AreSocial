"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CommunityCard } from "@/components/community/community-card";
import { createCommunityAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";
import { COMMUNITY_LIMITS } from "@aresocial/shared/validations/community";

const { nameMin, nameMax, namePattern, descriptionMax } = COMMUNITY_LIMITS;

/** Turns free text ("Trail Running!") into a valid name ("Trail_Running"). */
export function toCommunityName(text: string) {
  return text.trim().replace(/\s+/g, "_").replace(/\W/g, "").slice(0, nameMax);
}

function nameProblem(name: string) {
  if (!name) return null;
  if (!namePattern.test(name)) return "Only letters, numbers and underscores.";
  if (name.length < nameMin) return `At least ${nameMin} characters.`;
  return null;
}

/** Create a community, with a live preview of how its card will look. */
export function CreateCommunityForm({ onSuccess, initialName = "" }: { onSuccess?: () => void; initialName?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const problem = nameProblem(name);
  const canSubmit = !isPending && name.length >= nameMin && !problem;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);

    const formData = new FormData();
    formData.set("name", name);
    formData.set("description", description);

    startTransition(async () => {
      const result = await callAction(() => createCommunityAction(formData));
      if ("requestFailed" in result) return setError(result.error);
      if (result.error) {
        setError(result.error);
        return;
      }
      onSuccess?.();
      router.push(`/communities/${result.success}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-fg-subtle">Preview</p>
        <CommunityCard
          preview
          isLoggedIn
          community={{ id: "preview", name, description: description.trim() || null, memberCount: 1 }}
        />
        <p className="text-xs text-fg-subtle">The colour comes from the name. Moderators will be able to change it later.</p>
      </div>

      <Field
        id="community-name"
        label="Name"
        count={name.length}
        max={nameMax}
        error={problem}
        hint="Letters, numbers and underscores. This can't be changed later."
      >
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-fg-subtle">
            c/
          </span>
          <Input
            id="community-name"
            value={name}
            onChange={(e) => setName(e.target.value.replace(/\s+/g, "_").slice(0, nameMax))}
            placeholder="community_name"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={isPending}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? "community-name-error" : undefined}
            className="pl-8"
            required
          />
        </div>
      </Field>

      <Field id="community-description" label="Description" optional count={description.length} max={descriptionMax}>
        <Textarea
          id="community-description"
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, descriptionMax))}
          placeholder="What is this community about? Who is it for?"
          disabled={isPending}
          className="min-h-24"
        />
      </Field>

      {error && <InlineAlert tone="danger">{error}</InlineAlert>}

      <Button type="submit" size="lg" block disabled={!canSubmit}>
        <Sparkles />
        {isPending ? "Creating…" : "Create community"}
      </Button>
    </form>
  );
}
