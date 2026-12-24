import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));

/** A post created anywhere else could miss its activity record (#412). */
it("creates posts only through insertPost", () => {
  const inserts = ["src", "prisma"].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
      .map((file) => join(dir, file).replaceAll("\\", "/"))
      .filter((file) => /\.tsx?$/.test(file) && !file.startsWith("src/generated/"))
      .filter((file) => /\.post\s*\.(create|createMany|createManyAndReturn|upsert)\(/.test(readFileSync(join(root, file), "utf8")))
  );
  expect(inserts).toEqual(["src/lib/services/insert-post.ts"]);
});
