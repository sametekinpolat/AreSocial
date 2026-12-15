/**
 * Raises the version in the root package.json, the one place web and mobile
 * read it from (#249): `bump-version.bat patch|minor|major`, or
 * `node scripts/bump-version.mjs minor`. The build number needs no bumping:
 * it is the commit count and rises by itself.
 *
 * Commit the change like any other (it reaches staging with the next merge
 * to main). Going to 1.0.0 or another major asks for confirmation.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../package.json");
const part = process.argv[2];
if (!["patch", "minor", "major"].includes(part)) {
  console.error("Usage: bump-version patch|minor|major");
  process.exit(1);
}

const text = readFileSync(file, "utf8");
const pkg = JSON.parse(text);
const [major, minor, patch] = pkg.version.split(".").map(Number);
const next =
  part === "major" ? `${major + 1}.0.0` : part === "minor" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;

if (part === "major") {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Release ${next}? This is a major version. Type yes to continue: `);
  rl.close();
  if (answer.trim().toLowerCase() !== "yes") {
    console.log("Nothing changed.");
    process.exit(0);
  }
}

// Replace only the version line, so the rest of the file keeps its layout.
writeFileSync(file, text.replace(`"version": "${pkg.version}"`, `"version": "${next}"`));
console.log(`Version ${pkg.version} → ${next}. Commit package.json to ship it.`);
