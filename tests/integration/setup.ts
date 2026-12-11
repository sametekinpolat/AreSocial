import { afterAll, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";

// Emails are captured, not sent; tests read the token from the mock's calls.
vi.mock("@/lib/mail", () => ({
  sendVerificationEmail: vi.fn(async () => {}),
  sendEmailChangeEmail: vi.fn(async () => {}),
  sendPasswordResetEmail: vi.fn(async () => {}),
}));

let tables: string | null = null;

/** Every test starts from an empty database (migrations table excepted). */
beforeEach(async () => {
  if (tables === null) {
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    tables = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  }
  if (tables) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
  vi.clearAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});
