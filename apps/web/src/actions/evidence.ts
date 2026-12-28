"use server";

import {
  blockMediaHash,
  findMediaEvidence,
  getEvidenceLog,
  listBlockedFiles,
  openEvidenceFile,
  setEvidenceLegalHold,
  unblockMediaHash,
  type BlockedFile,
  type EvidenceLogPage,
  type EvidenceRecord,
} from "@/lib/services/evidence";
import type { ServiceResult } from "@/lib/services/result";
import {
  exportActivityRecords,
  listLegalHolds,
  lookUpActivityRecords,
  setRecordLegalHold,
  type ActiveLegalHold,
  type RecordLookup,
} from "@/lib/services/legal-records";
import { requireViewer } from "@/lib/viewer";

/** Evidence screen (#103). Every service checks for a global moderator and writes the access log. */

type Result<T = undefined> = { ok: false; error: string } | { ok: true; error?: undefined; success: string; data: T };

async function run<T>(call: (userId: string) => Promise<ServiceResult<T>>): Promise<Result<T>> {
  const session = await requireViewer("Not authenticated.");
  if (session.refused) return session.refused;
  const result = await call(session.user.id);
  return result.ok ? { ok: true, success: result.message, data: result.data } : { ok: false, error: result.error };
}

export async function searchEvidenceAction(q: string) {
  return run<EvidenceRecord[]>((userId) => findMediaEvidence(userId, { q }));
}

export async function openEvidenceFileAction(evidenceId: string) {
  return run<{ url: string; expiresInSeconds: number }>((userId) => openEvidenceFile(userId, evidenceId));
}

export async function setLegalHoldAction(input: { evidenceId: string; hold: boolean; reason?: string }) {
  return run((userId) => setEvidenceLegalHold(userId, input));
}

export async function blockFileAction(input: { evidenceId?: string; sha256?: string; reason: string }) {
  return run<{ sha256: string; hidden: number }>((userId) => blockMediaHash(userId, input));
}

export async function unblockFileAction(sha256: string) {
  return run((userId) => unblockMediaHash(userId, sha256));
}

export async function listBlockedFilesAction() {
  return run<BlockedFile[]>((userId) => listBlockedFiles(userId));
}

export async function getEvidenceLogAction(input: { actorId?: string; action?: string; cursor?: string }) {
  return run<EvidenceLogPage>((userId) => getEvidenceLog(userId, input));
}

/** `from` and `to` are `YYYY-MM-DD` days in Istanbul time. */
type RecordLookupInput = { q: string; reason: string; from?: string; to?: string };

/** Activity records (#267): reason required; every lookup and export is logged. */
export async function lookUpActivityRecordsAction(input: RecordLookupInput) {
  return run<RecordLookup>((userId) => lookUpActivityRecords(userId, input));
}

export async function exportActivityRecordsAction(input: RecordLookupInput) {
  return run<{ filename: string; csv: string }>((userId) => exportActivityRecords(userId, input));
}

export async function setRecordLegalHoldAction(input: { kind: string; targetId: string; hold: boolean; reason?: string }) {
  return run((userId) => setRecordLegalHold(userId, input));
}

export async function listLegalHoldsAction() {
  return run<ActiveLegalHold[]>((userId) => listLegalHolds(userId));
}
