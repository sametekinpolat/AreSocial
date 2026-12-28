/**
 * The worker's repeating jobs, in one list, so the worker that runs them and
 * the check that they succeed (lib/job-health.ts) can't disagree (#453).
 * Pushes are apart: they run every few seconds, only where they are turned
 * on, and lib/media/health.ts watches them.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type JobSchedule = {
  /** The scheduler's id in Redis. Renaming one leaves the old schedule running. */
  id: string;
  /** The job the worker runs. */
  name: string;
  queue: "media" | "emails";
  every: number;
};

export const JOB_SCHEDULES: JobSchedule[] = [
  // Removes uploads that were never finished, failed or got stuck.
  { id: "media-cleanup", name: "cleanup", queue: "media", every: HOUR },
  // Moves renditions whose access changed (removed posts) out of the public bucket.
  { id: "media-relocate", name: "relocate", queue: "media", every: MINUTE },
  // Archives evidence of deleted media and deletes queued objects.
  { id: "media-purge", name: "purge", queue: "media", every: MINUTE },
  // Erases hidden and deleted photos past MEDIA_EVIDENCE_RETENTION_DAYS (#455), unless something still needs them.
  { id: "media-expire", name: "expire", queue: "media", every: DAY },
  // Safety net for objects whose row is gone without an outbox entry.
  { id: "media-reconcile", name: "reconcile", queue: "media", every: DAY },
  // Deletes "Download your data" ZIPs past their expiry (#157).
  { id: "data-export-expire", name: "data-export-expire", queue: "media", every: HOUR },
  // Deletes link previews no post has used for 30 days, with their images (#104).
  { id: "link-preview-prune", name: "link-preview-prune", queue: "media", every: DAY },
  // Deletes notifications past NOTIFICATION_RETENTION_DAYS (#62), and closes invites nobody answered (#459).
  { id: "notifications-prune", name: "notifications-prune", queue: "media", every: DAY },
  // Final deletion of accounts past their 30-day grace period (#144).
  { id: "account-deletion", name: "account-deletion", queue: "media", every: DAY },
  // Hides the photos of communities deleted too long ago to restore (#399).
  { id: "deleted-communities", name: "deleted-communities", queue: "media", every: DAY },
  // Deletes activity records past LEGAL_RECORD_RETENTION_DAYS, unless on legal hold (#267).
  { id: "legal-records-expire", name: "legal-records-expire", queue: "media", every: DAY },
  // Erases the text of direct messages deleted or removed longer ago than
  // MEDIA_EVIDENCE_RETENTION_DAYS, unless on legal hold or still reported (#59).
  { id: "messages-expire", name: "messages-expire", queue: "media", every: DAY },
  // Moderators' 2FA resets take effect after 72 hours; spent sign-in challenges go (#348).
  { id: "two-factor", name: "two-factor", queue: "media", every: HOUR },
  // Fresh GeoLite2 files for session locations (#266); does nothing without a MaxMind key.
  { id: "geoip-update", name: "geoip-update", queue: "media", every: 7 * DAY },
  // Removes emails that couldn't be sent a day ago, with their addresses (#452).
  { id: "email-prune", name: "prune", queue: "emails", every: HOUR },
];

/** A job is late after missing about two runs. Frequent ones get longer, so a deploy or a slow upload isn't an alarm. */
export const lateAfterMs = (schedule: JobSchedule) => Math.max(2 * schedule.every, 30 * MINUTE);
