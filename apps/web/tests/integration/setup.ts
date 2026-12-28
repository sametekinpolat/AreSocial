import { afterAll, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { setFallbackOrigin } from "@/lib/origin";
import { __resetLimitForTests, resendAddressRateLimit, signUpEmailRateLimit } from "@/lib/rate-limit";

/**
 * Services record where actions came from (#267). Routes set it per request;
 * tests that call services directly get this one. Tests about origins set
 * their own with runWithOrigin.
 */
export const TEST_ORIGIN = {
  client: "SYSTEM",
  webSessionId: null,
  mobileSessionId: null,
  ip: "192.0.2.10",
  port: null,
  userAgent: "integration-tests",
} as const;
setFallbackOrigin({ ...TEST_ORIGIN });

// Emails are captured, not sent; tests read the token from the mock's calls.
vi.mock("@/lib/mail", () => ({
  sendVerificationEmail: vi.fn(async () => {}),
  sendSignUpAttemptEmail: vi.fn(async () => {}),
  sendEmailChangeEmail: vi.fn(async () => {}),
  sendEmailChangeRequestedEmail: vi.fn(async () => {}),
  sendEmailChangedEmail: vi.fn(async () => {}),
  sendPasswordResetEmail: vi.fn(async () => {}),
  sendDataExportReadyEmail: vi.fn(async () => {}),
  sendNewSignInEmail: vi.fn(async () => {}),
  sendMoreSignInsEmail: vi.fn(async () => {}),
  sendAccountDeletionRequestedEmail: vi.fn(async () => {}),
  sendAccountDeletionCancelledEmail: vi.fn(async () => {}),
  sendAccountDeletedEmail: vi.fn(async () => {}),
  sendSignInMethodEmail: vi.fn(async () => {}),
  sendStaffVerificationEmail: vi.fn(async () => {}),
  sendTwoFactorCodeEmail: vi.fn(async () => {}),
  sendTwoFactorChangeEmail: vi.fn(async () => {}),
  sendTwoFactorLockedEmail: vi.fn(async () => {}),
  sendTwoFactorResetRequestedEmail: vi.fn(async () => {}),
  sendTwoFactorResetDoneEmail: vi.fn(async () => {}),
}));

type Reset = { dirtyQuery: string; order: Map<string, number> };
let reset: Reset | null = null;

/**
 * Lists the tables (children before the tables they reference, so every
 * DELETE passes its foreign keys) and a query that finds what the last test
 * left behind: tables with rows, and sequences that were used.
 */
async function prepareReset(): Promise<Reset> {
  // The evidence access log can't be emptied (append-only trigger); tests tell rows apart by actor.
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'EvidenceAccessLog')`;
  const fks = await prisma.$queryRaw<{ child: string; parent: string }[]>`
    SELECT c.relname AS child, p.relname AS parent FROM pg_constraint k
    JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
    WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace AND k.conrelid <> k.confrelid`;

  // Visiting a table numbers its children first, so a smaller number deletes earlier.
  const order = new Map<string, number>();
  let next = 0;
  const visit = (table: string) => {
    if (order.has(table)) return;
    order.set(table, Infinity); // no FK cycles in the schema; this only stops a loop if one appears
    for (const fk of fks) if (fk.parent === table) visit(fk.child);
    order.set(table, next++);
  };
  for (const { name } of tables) visit(name);

  const dirtyQuery = [
    ...tables.map(
      ({ name }) =>
        `SELECT 'table' AS kind, '${name}' AS name WHERE EXISTS (SELECT 1 FROM "public"."${name}")`,
    ),
    `SELECT 'sequence', format('%I.%I', schemaname, sequencename) FROM pg_sequences
     WHERE schemaname = 'public' AND last_value IS NOT NULL`,
  ].join("\nUNION ALL\n");
  return { dirtyQuery, order };
}

/**
 * Every test starts from an empty database (migrations table excepted), with
 * sequences reset as RESTART IDENTITY would. TRUNCATE recreates the files of
 * every table it touches, and CASCADE from "User" reaches nearly all of them:
 * ~300 ms a test on Windows. Deleting the few rows a test wrote is far cheaper.
 */
beforeEach(async () => {
  reset ??= await prepareReset();
  // Delete triggers can queue rows (Media adds to MediaDeletion), so look again until clean.
  for (let pass = 0; ; pass++) {
    const dirty = await prisma.$queryRawUnsafe<
      { kind: "table" | "sequence"; name: string }[]
    >(reset.dirtyQuery);
    const tables = dirty.filter((d) => d.kind === "table").map((d) => d.name);
    if (tables.length === 0) {
      for (const { name } of dirty)
        await prisma.$executeRawUnsafe(`ALTER SEQUENCE ${name} RESTART`);
      break;
    }
    if (pass === 3)
      throw new Error(`Test reset left rows in ${tables.join(", ")}`);
    tables.sort((a, b) => reset!.order.get(a)! - reset!.order.get(b)!);
    const deletes = tables.map((t) => `DELETE FROM "public"."${t}";`).join(" ");
    await prisma.$executeRawUnsafe(`DO $$ BEGIN ${deletes} END $$`);
  }
  // Tests sign up with the same few addresses; the accounts are gone, so their email counts go too (#406).
  await __resetLimitForTests(resendAddressRateLimit);
  await __resetLimitForTests(signUpEmailRateLimit);
  vi.clearAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});
