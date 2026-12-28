/**
 * Writes the result of a Playwright run to the GitHub job summary (#653): test
 * counts, the time each file took, and the tests that only passed on their
 * retry, which are also shown as warnings. It never fails the job: the test
 * step does that.
 *
 * Usage: node scripts/e2e-summary.mjs <Playwright JSON report>
 */
import { appendFileSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * @typedef {{ results: { duration: number }[], status: string, projectName: string }} Test
 * @typedef {{ title: string, file: string, line: number, tests: Test[] }} Spec
 * @typedef {{ title: string, file?: string, specs?: Spec[], suites?: Suite[] }} Suite
 */

/** @param {{ suites: Suite[] }} report */
export function summarize(report) {
  /** @type {Record<string, number>} */
  const counts = { expected: 0, flaky: 0, unexpected: 0, skipped: 0 };
  /** @type {Map<string, { tests: number, ms: number }>} */
  const files = new Map();
  /** @type {{ title: string, file: string, line: number }[]} */
  const flaky = [];

  const visit = (/** @type {Suite} */ suite, /** @type {string[]} */ parents) => {
    // The outermost suite is the file itself.
    const titles = suite.title === suite.file ? parents : [...parents, suite.title];
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        counts[test.status]++;
        const file = files.get(spec.file) ?? { tests: 0, ms: 0 };
        file.tests++;
        for (const result of test.results) file.ms += result.duration;
        files.set(spec.file, file);
        if (test.status === "flaky") flaky.push({ title: [...titles, spec.title].join(" › "), file: spec.file, line: spec.line });
      }
    }
    for (const child of suite.suites ?? []) visit(child, titles);
  };
  for (const suite of report.suites) visit(suite, []);
  return { counts, files, flaky };
}

/** @param {ReturnType<typeof summarize>} summary */
export function toMarkdown({ counts, files, flaky }) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const lines = [
    `**${total} browser tests:** ${counts.expected} passed, ${counts.flaky} passed only on a retry, ${counts.unexpected} failed, ${counts.skipped} skipped`,
    "",
  ];
  if (flaky.length) lines.push("### Passed only on a retry", "", ...flaky.map((t) => `- \`${t.file}:${t.line}\` ${t.title}`), "");
  lines.push("<details><summary>Time per file</summary>", "", "| File | Tests | Seconds |", "| --- | ---: | ---: |");
  for (const [file, { tests, ms }] of [...files].sort((a, b) => b[1].ms - a[1].ms)) {
    lines.push(`| ${file} | ${tests} | ${(ms / 1000).toFixed(1)} |`);
  }
  return [...lines, "", "</details>", ""].join("\n");
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const summary = summarize(JSON.parse(readFileSync(process.argv[2], "utf8")));
    for (const { title, file, line } of summary.flaky) {
      console.log(`::warning file=apps/web/tests/e2e/${file},line=${line},title=Passed only on a retry::${title}`);
    }
    const markdown = toMarkdown(summary);
    console.log(markdown);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  } catch (error) {
    // No report: the run stopped before any test, and its own step says why.
    console.log(`::warning title=No browser test summary::${error instanceof Error ? error.message : error}`);
  }
}
