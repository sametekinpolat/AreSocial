"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { CommunityCard } from "@/components/community/community-card";
import { useMountedRef } from "@/hooks/use-mounted-ref";
import { useFormError } from "@/hooks/use-form-error";
import { useSend } from "@/hooks/use-send";
import { createCommunityAction } from "@/actions/communities";
import { callAction } from "@/lib/call-action";
import { COMMUNITY_LIMITS, nameProblem } from "@aresocial/shared/validations/community";

const { nameMin, nameMax, descriptionMax } = COMMUNITY_LIMITS;

/** Create a community, with a live preview of how its card will look. */
export function CreateCommunityForm({ onSuccess, initialName = "" }: { onSuccess?: () => void; initialName?: string }) {
  const router = useRouter();
  const [isPending, send] = useSend();
  const mounted = useMountedRef();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState("");
  const [error, setError] = useFormError("Your community wasn't created.");
  /** The community that already has the name (#421). */
  const [existing, setExisting] = useState<string | null>(null);

  const problem = nameProblem(name);
  const canSubmit = !isPending && name.length >= nameMin && !problem;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setExisting(null);

    const formData = new FormData();
    formData.set("name", name);
    formData.set("description", description);

    send(async () => {
      const result = await callAction(() => createCommunityAction(formData));
      if ("requestFailed" in result) return setError(result.error);
      if (result.error) {
        setError(result.error);
        setExisting(result.existing ?? null);
        return;
      }
      if (!mounted.current) return void toast.success(`c/${result.success} is created`); // another page is open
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
      {existing && (
        <Button asChild variant="soft" block>
          <Link href={`/communities/${existing}`} onClick={onSuccess}>
            Open c/{existing}
          </Link>
        </Button>
      )}

      <Button type="submit" size="lg" block disabled={!canSubmit}>
        <Sparkles />
        {isPending ? "Creating…" : "Create community"}
      </Button>
    </form>
  );
}
