/**
 * Shows which photos the daily "expire" job would erase for good (#455), and
 * changes nothing: `pnpm media:expiry`. Use `--days 365` to see what a
 * retention period would do before setting MEDIA_EVIDENCE_RETENTION_DAYS.
 */
import { parseArgs } from "node:util";
import { evidenceRetentionDays, formatBytes } from "../src/lib/media/config";
import { prisma } from "../src/lib/prisma";
import { EXPIRY_PER_RUN, previewExpiry } from "../src/lib/services/media-expiry";

const { values } = parseArgs({ options: { days: { type: "string" } } });
const days = values.days === undefined ? evidenceRetentionDays() : Number(values.days);
if (!Number.isFinite(days) || days <= 0) {
  console.error("--days must be a number above 0.");
  process.exit(1);
}

const p = await previewExpiry(days);
const photos = p.hidden + p.evidence;
console.log(`Retention period: ${p.days} days${values.days === undefined ? "" : " (only for this preview)"}.`);
console.log(`Photos hidden or deleted before ${p.cutoff.toISOString()} are past it.\n`);
console.log(`Would be erased: ${photos} photos${photos ? ` (${formatBytes(p.bytes)})` : ""}`);
console.log(`  of deleted or removed posts, or blocked: ${p.hidden}`);
console.log(`  edited out of a post, or replaced: ${p.evidence}`);
console.log(`Records of deleted accounts that would go: ${p.accounts}`);
console.log(`Past the period but kept (legal hold, open report, or not in the vault yet): ${p.keptBack}`);
if (photos > EXPIRY_PER_RUN) console.log(`\nOne daily run erases at most about ${EXPIRY_PER_RUN}; the rest follows on the next days.`);
console.log("\nNothing was changed.");
await prisma.$disconnect();
process.exit(0);
