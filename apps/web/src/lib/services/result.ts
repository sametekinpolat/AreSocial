import type { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { ServiceErrorCode, ServiceFail, ServiceOk, ServiceResult } from "@aresocial/shared/result";

/**
 * What every service returns. Services never throw for expected outcomes
 * (bad input, missing record, no permission); they return `fail(...)` so any
 * caller — a server action today, an HTTP route or the mobile API later —
 * can turn the result into its own response shape.
 *
 * The types live in `@aresocial/shared/result` so the mobile app shares them.
 */
export type { ServiceErrorCode, ServiceFail, ServiceOk, ServiceResult };

export function ok(message: string): ServiceOk<undefined>;
export function ok<T>(message: string, data: T): ServiceOk<T>;
export function ok<T>(message: string, data?: T): ServiceOk<T | undefined> {
  return { ok: true, message, data };
}

export function fail(code: ServiceErrorCode, error: string): ServiceFail {
  return { ok: false, code, error };
}

/** First validation message, or `fallback` when zod gives none. */
export function invalid(error: ZodError, fallback: string, prefix = ""): ServiceFail {
  const message = error.issues[0]?.message;
  return fail("INVALID", message ? prefix + message : fallback);
}

/**
 * Runs the write part of a service. Unexpected errors are logged under
 * `label` and turned into an INTERNAL failure with `fallback` as the text.
 */
export async function guard<T>(
  label: string,
  fallback: string,
  run: () => Promise<ServiceResult<T>>
): Promise<ServiceResult<T>> {
  try {
    return await run();
  } catch (error) {
    console.error(`${label} failed`, error);
    return fail("INTERNAL", fallback);
  }
}

/** Unique-constraint violation (e.g. a name or membership that already exists). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** The `{ error } | { success }` shape the web forms already understand. */
export type ActionState = { error?: string; success?: string };

export function toActionState(result: ServiceResult<unknown>): ActionState {
  return result.ok ? { success: result.message } : { error: result.error };
}
