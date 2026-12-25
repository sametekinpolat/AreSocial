import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { toPreviewText } from "@aresocial/shared/rich-text/plain-text";
import type { RichTextDoc } from "@aresocial/shared/rich-text/schema";

/**
 * What people see of a post or comment outside its own page: cards, lists,
 * notifications and search (#418). `body` includes hidden spoilers, so never
 * show it there. Moderation and the data export keep using `body`.
 */
export function previewTextOf<T extends string | null>(row: { body: T; previewText: string | null }): T | string {
  return row.previewText ?? row.body;
}

/** The same in SQL, for a "Post" or "Comment" row called `alias`. */
export const previewTextSql = (alias: Prisma.Sql) => Prisma.sql`coalesce(${alias}."previewText", ${alias}.body)`;

const BATCH = 200;

/**
 * Works out `previewText` again for every post and comment that has a spoiler
 * or a stored preview, and returns how many changed. Safe to repeat. Raw SQL
 * leaves `updatedAt` alone, and a row edited in the meantime is skipped: the
 * edit saved its own preview.
 */
export async function fillPreviewTexts(): Promise<{ posts: number; comments: number }> {
  return { posts: await fillTable(Prisma.sql`"Post"`), comments: await fillTable(Prisma.sql`"Comment"`) };
}

async function fillTable(table: Prisma.Sql): Promise<number> {
  let changed = 0;
  let after = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const rows = await prisma.$queryRaw<{ id: string; content: RichTextDoc | null; previewText: string | null }[]>`
      SELECT id, content, "previewText" FROM ${table}
      WHERE id > ${after}::uuid
        AND ("previewText" IS NOT NULL OR jsonb_path_exists(content, '$.**.marks[*] ? (@.type == "spoiler")'))
      ORDER BY id LIMIT ${BATCH}`;
    for (const row of rows) {
      const previewText = toPreviewText(row.content);
      if (previewText === row.previewText) continue;
      changed += await prisma.$executeRaw`
        UPDATE ${table} SET "previewText" = ${previewText}
        WHERE id = ${row.id}::uuid
          AND content IS NOT DISTINCT FROM ${row.content && JSON.stringify(row.content)}::jsonb`;
    }
    if (rows.length < BATCH) return changed;
    after = rows[rows.length - 1].id;
  }
}
