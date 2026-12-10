/**
 * Prints the media pipeline's health (#102) and exits 1 when something is
 * wrong, for cron jobs and quick checks: `npm run media:health`.
 */
import { getMediaHealth } from "../src/lib/media/health";
import { mediaQueue } from "../src/lib/media/queue";
import { prisma } from "../src/lib/prisma";

const health = await getMediaHealth();
console.log(JSON.stringify(health, null, 2));
console.log(health.healthy ? "\nMedia pipeline is healthy." : `\nProblems:\n- ${health.problems.join("\n- ")}`);
await mediaQueue().close();
await prisma.$disconnect();
process.exit(health.healthy ? 0 : 1);
