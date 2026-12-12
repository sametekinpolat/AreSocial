"use server";

import { auth } from "@/auth";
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

/** Evidence screen (#103). Every service checks for a global moderator and writes the access log. */

type Result<T = undefined> = { ok: false; error: string } | { ok: true; error?: undefined; success: string; data: T };

async function run<T>(call: (userId: string) => Promise<ServiceResult<T>>): Promise<Result<T>> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Not authenticated." };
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
