import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The API's routes, read from their folders, for tests that compare them with a list (#161, #465). */

const APP_DIR = path.resolve(__dirname, "../../src/app");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/** Every route handler under `dir` of `src/app`: `posts/[id]/route.ts` gives `/posts/{id}`, once per method. */
export function listRoutes(dir = "") {
  return readdirSync(path.join(APP_DIR, dir), { recursive: true, encoding: "utf8" })
    .filter((entry) => path.basename(entry) === "route.ts")
    .flatMap((entry) => {
      const file = path.join(APP_DIR, dir, entry);
      const source = readFileSync(file, "utf8");
      const folder = path.relative(APP_DIR, path.dirname(file)).split(path.sep).join("/");
      const url = "/" + folder.replace(/\[([^\]]+)\]/g, "{$1}");
      return METHODS.filter((m) => new RegExp(`export\\s+(const|async\\s+function|function)\\s+(${m}\\b|\\{[^}]*\\b${m}\\b)`).test(source)).map(
        (method) => ({ method, path: url, source })
      );
    });
}
