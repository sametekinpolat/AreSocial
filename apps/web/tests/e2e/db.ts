import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";
import { loadEnv } from "vite";
import { E2E, resolveTestEnv } from "../integration/test-env";

/**
 * Direct access to the e2e database for the few things a browser can't
 * reach, like the emailed verification token, or to set up data quickly.
 */
const { databaseUrl } = resolveTestEnv({ ...loadEnv("test", process.cwd(), ""), ...process.env }, E2E);
const pool = new Pool({ connectionString: databaseUrl, max: 2 });

export async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, params)).rows as T[];
}

export async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const [row] = await query<T>(sql, params);
  if (!row) throw new Error(`No row for: ${sql}`);
  return row;
}

/**
 * A working verification link token for `email`. The database keeps only a
 * hash of the emailed token (#213), so this swaps in the hash of a new one
 * and returns that, as if the email had carried it.
 */
export async function verificationTokenFor(email: string) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const rows = await query(`UPDATE "VerificationToken" SET token = $2 WHERE identifier = $1 RETURNING identifier`, [email, hash]);
  if (rows.length !== 1) throw new Error(`Expected one verification token for ${email}, found ${rows.length}`);
  return token;
}

export const idOf = async (table: "User" | "Community", column: "username" | "name", value: string) =>
  (await one<{ id: string }>(`SELECT id FROM "${table}" WHERE "${column}" = $1`, [value])).id;
