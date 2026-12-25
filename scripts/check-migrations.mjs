/**
 * Checks that new database migrations sort after every migration already
 * merged (#451). Prisma runs them in the order of their folder names, so one
 * that sorts earlier runs last on existing databases but not on new ones.
 *
 * CI compares the merge commit with its first parent. To compare your own
 * commits: `node scripts/check-migrations.mjs origin/development`.
 */
import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = "apps/web/prisma/migrations/";
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * Folders the check skips, each with the reason. Only for correcting a mistake
 * that is already merged: databases that ran the migration need fixing by hand.
 * To rename one, list its old name; the new name is still checked.
 * @type {Record<string, string>}
 */
const EXCEPTIONS = {};

/** The date a folder name starts with, in ms, or null if it isn't a real one. */
function dateOf(/** @type {string} */ name) {
  const parts = name.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)_./);
  if (!parts) return null;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  const time = Date.UTC(year, month - 1, day, hour, minute, second);
  return stamp(time) === name.slice(0, 14) ? time : null;
}

function stamp(/** @type {number} */ time) {
  return new Date(time).toISOString().replace(/\D/g, "").slice(0, 14);
}

/**
 * Compares two sets of migrations, each a map from folder name to a
 * fingerprint of its content. Returns one message per problem.
 * @param {Record<string, string>} base
 * @param {Record<string, string>} current
 * @param {{ now?: number, exceptions?: Record<string, string> }} [options]
 * @returns {string[]}
 */
export function checkMigrations(base, current, { now = Date.now(), exceptions = EXCEPTIONS } = {}) {
  const isException = (/** @type {string} */ name) => Object.hasOwn(exceptions, name);
  const problems = [];
  const renamed = new Set();
  const added = Object.keys(current).filter((name) => !Object.hasOwn(base, name)).sort();

  for (const name of Object.keys(base).sort()) {
    if (isException(name) || current[name] === base[name]) continue;
    const rule = "Databases have already run it, so put it back and make the change in a new migration.";
    if (Object.hasOwn(current, name)) {
      problems.push(`${name} is already merged and was edited. ${rule}`);
      continue;
    }
    const newName = added.find((other) => current[other] === base[name] && !renamed.has(other));
    if (newName) renamed.add(newName);
    problems.push(
      newName
        ? `${name} is already merged and was renamed to ${newName}. Databases have already run it, so change the name back.`
        : `${name} is already merged and was deleted. ${rule} If you didn't delete it, your branch is behind: update it.`,
    );
  }

  // A merged migration that is being corrected no longer counts as the newest.
  const newest = Object.keys(base)
    .filter((name) => dateOf(name) !== null && (Object.hasOwn(current, name) || !isException(name)))
    .sort()
    .at(-1);
  let last = newest ? /** @type {number} */ (dateOf(newest)) : -Infinity;
  const wrong = [];
  for (const name of added) {
    if (isException(name) || renamed.has(name)) continue;
    const time = dateOf(name);
    if (time === null) {
      wrong.push({ name, reason: "doesn't start with a valid date and time (YYYYMMDDHHMMSS_what_changed)" });
    } else if (time <= last) {
      wrong.push({ name, reason: "must have a later date than every migration before it" });
    } else if (time > Math.max(now, last) + DAY) {
      wrong.push({ name, reason: "is dated more than 24 hours ahead, which would force every later migration past it" });
    } else {
      last = time;
    }
  }

  // Suggested names come after everything that is right, so they always work.
  for (const { name, reason } of wrong) {
    last = Math.max(now, last + 5 * MINUTE);
    const label = name.replace(/^[\d_]+/, "") || "what_changed";
    problems.push(
      `${name} ${reason}. The newest merged migration is ${newest ?? "none"}. Rename the folder to ${stamp(last)}_${label}`,
    );
  }
  return problems;
}

/** Reads the migrations of a commit, with git's own hashes as fingerprints. */
function readMigrations(/** @type {string} */ commit) {
  const files = execFileSync("git", ["ls-tree", "-r", "-z", "--full-tree", commit, "--", DIR], { encoding: "utf8" });
  /** @type {Record<string, string>} */
  const migrations = {};
  for (const line of files.split("\0").filter(Boolean)) {
    const [info, path] = line.split("\t");
    const [folder, ...file] = path.slice(DIR.length).split("/");
    // Files next to the folders, such as migration_lock.toml, aren't migrations.
    if (file.length) migrations[folder] = `${migrations[folder] ?? ""}${file.join("/")} ${info.split(" ")[2]}\n`;
  }
  return migrations;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const base = process.argv[2] ?? "HEAD^1";
  const current = readMigrations("HEAD");
  const count = Object.keys(current).length;
  const problems = count ? checkMigrations(readMigrations(base), current) : [`No migrations found in ${DIR}`];
  if (problems.length) {
    // On GitHub this also shows the message at the top of the run.
    const prefix = process.env.GITHUB_ACTIONS ? "::error title=Database migrations::" : "- ";
    for (const problem of problems) console.error(prefix + problem);
    console.error('See "Database changes" in CONTRIBUTING.md.');
    process.exit(1);
  }
  console.log(`Migrations are in order: ${count} checked against ${base}.`);
}
