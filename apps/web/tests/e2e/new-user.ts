import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import { E2E_PASSWORD } from "./data";
import { query } from "./db";
import { logIn } from "./fixtures";

/** An account of its own, so the seeded users stay as they are. */
export async function newUser(columns: Record<string, unknown> = {}) {
  const username = `e2e_ff_${randomUUID().slice(0, 8)}`;
  const user = { id: randomUUID(), username, email: `${username}@e2e.test`, name: "Fay Form", ...columns };
  const row = { ...user, passwordHash: await bcrypt.hash(E2E_PASSWORD, 4), emailVerified: new Date() };
  const names = Object.keys(row);
  await query(
    `INSERT INTO "User" (${names.map((n) => `"${n}"`).join(", ")}) VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")})`,
    Object.values(row)
  );
  return user;
}

export async function signedIn(page: Page) {
  const user = await newUser();
  await logIn(page, user.username);
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  return user;
}
