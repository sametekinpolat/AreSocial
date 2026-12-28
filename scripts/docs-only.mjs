/**
 * Tells CI whether a pull request changes only documents, so the browser and
 * integration tests can be skipped (#653). Neither suite, nor the site's build,
 * reads these files. Two unit tests do read docs/, so unit tests always run.
 *
 * CI compares the merge commit with its first parent, which is exactly what the
 * pull request changes. Anything unexpected counts as "not only documents".
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Anything not listed here runs every test. */
const DOCUMENTS = [
  /^[^/]+\.md$/, // README.md, CONTRIBUTING.md
  /^docs\/.+\.(md|svg)$/,
  /^\.github\/[^/]+\.md$/,
  /^\.claude\/.+\.md$/,
  /^apps\/[^/]+\/[^/]+\.md$/, // the apps' own README.md and AGENTS.md
];

/** @param {string[]} files */
export function isDocsOnly(files) {
  return files.length > 0 && files.every((file) => DOCUMENTS.some((pattern) => pattern.test(file)));
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  let docsOnly = false;
  try {
    // --no-renames lists both names of a moved file, so code moved into docs/ still counts as code.
    const files = execFileSync("git", ["diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD"], { encoding: "utf8" })
      .split("\0")
      .filter(Boolean);
    docsOnly = isDocsOnly(files);
    console.log(`${files.length} changed files:\n${files.join("\n")}`);
  } catch (error) {
    console.error("Couldn't list the changed files, so every test runs.", error);
  }
  console.log(docsOnly ? "Only documents: the slow tests are skipped." : "Not only documents: every test runs.");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `docs_only=${docsOnly}\n`);
}
