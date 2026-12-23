/**
 * Prints the media pipeline's health (#102) and exits 1 when something is
 * wrong, for cron jobs and quick checks: `pnpm media:health`.
 */
import { getMediaHealth } from "../src/lib/media/health";
import { prisma } from "../src/lib/prisma";

const health = await getMediaHealth().catch((error) => {
  console.error("Redis or the database couldn't be reached.", error);
  process.exit(1);
});
console.log(JSON.stringify(health, null, 2));
console.log(health.healthy ? "\nMedia pipeline is healthy." : `\nProblems:\n- ${health.problems.join("\n- ")}`);
await prisma.$disconnect();
process.exit(health.healthy ? 0 : 1);
