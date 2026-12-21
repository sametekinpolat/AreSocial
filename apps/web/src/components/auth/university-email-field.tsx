"use client";

import { Check, TriangleAlert } from "lucide-react";
import { z } from "zod";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NOT_UNIVERSITY_WARNING,
  STAFF_ADDRESS_NOTE,
  checkUniversityEmail,
  universityEmailMessage,
  type UniversityConfig,
  type UniversityEmailCheck,
} from "@aresocial/shared/university";

const wellFormed = z.email();

/** What the sign-up form shows for the address typed so far (#274). */
export type EmailFieldState =
  | { status: "empty" }
  /** Not an address yet: the button stays off, without nagging mid-word. */
  | { status: "malformed"; suggestion: string | null }
  | ({ status: "checked" } & UniversityEmailCheck);

/**
 * Checked on the device, instantly. Only the shape blocks submitting: any
 * well-formed address may be on the invitation list, which only the server
 * checks, on submit. Nothing here says whether an address is registered.
 */
export function emailFieldState(email: string, config: UniversityConfig): EmailFieldState {
  const address = email.trim().toLowerCase();
  if (!address) return { status: "empty" };
  const check = checkUniversityEmail(address, config);
  if (!wellFormed.safeParse(address).success) {
    return { status: "malformed", suggestion: check.kind === "other" ? check.suggestion : null };
  }
  return { status: "checked", ...check };
}

export const emailBlocked = (state: EmailFieldState) => state.status !== "checked";

export function UniversityEmailField({
  value,
  onChange,
  state,
  config,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  state: EmailFieldState;
  config: UniversityConfig;
  disabled?: boolean;
}) {
  const suggestion = state.status === "malformed" || (state.status === "checked" && state.kind === "other") ? state.suggestion : null;
  let hint: React.ReactNode = universityEmailMessage(config.universityEmailDomains);
  if (state.status === "checked" && state.kind === "university") {
    hint = (
      <span className="flex flex-col gap-0.5">
        <span className="inline-flex items-center gap-1 font-medium text-success">
          <Check className="size-3.5" aria-hidden /> University email
        </span>
        {state.staff && <span>{STAFF_ADDRESS_NOTE}</span>}
      </span>
    );
  } else if (state.status === "checked") {
    hint = (
      <span className="inline-flex items-start gap-1 font-medium text-warning">
        <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden /> {NOT_UNIVERSITY_WARNING}
      </span>
    );
  }

  return (
    <div className="space-y-1.5">
      <Field id="email" label="Email" hint={<span aria-live="polite">{hint}</span>}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={`you@${config.universityEmailDomains[0] ?? "university.edu"}`}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
        />
      </Field>
      {suggestion && (
        <button
          type="button"
          onClick={() => onChange(suggestion)}
          disabled={disabled}
          className="text-xs font-medium text-tint-text hover:underline"
        >
          Did you mean {suggestion}?
        </button>
      )}
    </div>
  );
}
