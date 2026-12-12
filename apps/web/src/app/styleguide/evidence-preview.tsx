"use client";

import { useState } from "react";
import { EvidenceScreen } from "@/components/moderation/evidence/evidence-screen";
import type { EvidenceRecord } from "@/lib/services/evidence";

/** Mock data for the evidence screen (#103; dev styleguide only). Buttons call the real actions and fail here. */
export function EvidencePreview() {
  const [base] = useState(() => Date.now());
  const ago = (days: number) => new Date(base - days * 86_400_000);
  const hash = (c: string) => c.repeat(64);
  const record = (over: Partial<EvidenceRecord>): EvidenceRecord => ({
    id: "3f2a8c10-0000-4000-8000-000000000001",
    purpose: "POST_IMAGE",
    postId: "5b1c0d22-0000-4000-8000-000000000001",
    commentId: null,
    post: { title: "Weekend long run photos", path: "/communities/runners/comments/x/weekend" },
    uploader: { id: "u1", username: "ali_k", email: "ali@example.com", deleted: false },
    sha256: hash("a"),
    blocked: false,
    accessAtDeletion: "PUBLIC",
    uploadedAt: ago(40),
    deletedAt: ago(12),
    expiresAt: new Date(ago(12).getTime() + 3650 * 86_400_000),
    legalHold: false,
    legalHoldReason: null,
    hasFile: true,
    ...over,
  });

  return (
    <EvidenceScreen
      loadError={null}
      search={{
        query: "ali_k",
        records: [
          record({}),
          record({
            id: "3f2a8c10-0000-4000-8000-000000000002",
            purpose: "AVATAR",
            postId: null,
            post: null,
            uploader: { id: "u2", username: "gone_user", email: "gone@example.com", deleted: true },
            sha256: hash("b"),
            blocked: true,
            accessAtDeletion: "ADMINS",
            legalHold: true,
            legalHoldReason: "Istanbul prosecutor's request 2026/451",
            expiresAt: null,
          }),
          record({ id: "3f2a8c10-0000-4000-8000-000000000003", post: null, accessAtDeletion: "MODERATORS", sha256: null }),
        ],
      }}
      blocked={[{ sha256: hash("b"), reason: "Doxxing: a photo of a student ID card", blockedBy: "samet", createdAt: ago(3) }]}
      log={{
        actors: [{ id: "m1", username: "samet" }],
        nextCursor: "00000000-0000-4000-8000-000000000000",
        entries: [
          { id: "l1", actorId: "m1", actorUsername: "samet", action: "SEARCH", evidenceId: null, sha256: null, targetUserId: "u1", targetPostId: null, details: { query: "ali_k", found: 3 }, createdAt: ago(0.001) },
          { id: "l2", actorId: "m1", actorUsername: "samet", action: "LEGAL_HOLD", evidenceId: "3f2a8c10-0000-4000-8000-000000000002", sha256: hash("b"), targetUserId: "u2", targetPostId: null, details: { reason: "Istanbul prosecutor's request 2026/451" }, createdAt: ago(1) },
          { id: "l3", actorId: "m1", actorUsername: "samet", action: "BLOCK_FILE", evidenceId: "3f2a8c10-0000-4000-8000-000000000002", sha256: hash("b"), targetUserId: null, targetPostId: null, details: { reason: "Doxxing: a photo of a student ID card", hidden: 2 }, createdAt: ago(3) },
          { id: "l4", actorId: "m1", actorUsername: "samet", action: "VIEW_REMOVED_MEDIA", evidenceId: null, sha256: null, targetUserId: null, targetPostId: "p1", details: { mediaIds: ["a", "b"] }, createdAt: ago(4) },
        ],
      }}
    />
  );
}
