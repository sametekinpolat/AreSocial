"use server";

import { withWebOrigin } from "@/lib/web-origin";
import { revalidatePath } from "next/cache";
import {
  createReport,
  getPlatformReports,
  getReportOptions,
  reviewPlatformReport,
  type PlatformDecision,
  type ReportOptions,
  type ReportTarget,
} from "@/lib/services/reports";
import { fail } from "@/lib/services/result";
import type { ModerationReportStatus } from "@aresocial/shared/api";
import { APP_UPDATED_MESSAGE } from "@aresocial/shared/request-errors";
import { ModerationReportsQuerySchema } from "@aresocial/shared/validations/api";
import type { ReportInput } from "@aresocial/shared/validations/report";
import { requireViewer } from "@/lib/viewer";

/** Reports (#113). The reporter or reviewer always comes from the session. */

export async function getReportOptionsAction(target: ReportTarget): Promise<{ error: string } | ReportOptions> {
  const session = await requireViewer("You must be logged in to report.");
  if (session.refused) return session.refused;
  const result = await getReportOptions(session.user.id, target);
  return result.ok ? result.data : { error: result.error };
}

export async function reportAction(
  target: ReportTarget,
  input: ReportInput
): Promise<{ error: string } | { success: string; duplicate: boolean }> {
  const session = await requireViewer("You must be logged in to report.");
  if (session.refused) return session.refused;
  const result = await withWebOrigin(() => createReport(session.user.id, target, input));
  return result.ok ? { success: result.message, duplicate: result.data.duplicate } : { error: result.error };
}

/** The next page of the site-wide queue (#410); the service checks the role each time. */
export async function getPlatformReportsAction(status: ModerationReportStatus, cursor?: string | null) {
  const session = await requireViewer("Not authenticated.");
  if (session.refused) return session.refused;
  const query = ModerationReportsQuerySchema.safeParse({ status, cursor: cursor ?? undefined });
  if (!query.success) return fail("INVALID", APP_UPDATED_MESSAGE);
  return getPlatformReports(session.user.id, query.data);
}

export async function reviewPlatformReportAction(
  reportId: string,
  decision: PlatformDecision,
  reason?: string
): Promise<{ error?: string; success?: string }> {
  const session = await requireViewer("Not authenticated.");
  if (session.refused) return session.refused;
  const result = await reviewPlatformReport(session.user.id, reportId, decision, reason);
  if (!result.ok) return { error: result.error };
  revalidatePath("/moderation");
  return { success: result.message };
}
