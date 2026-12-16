import { afterAll, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { setFallbackOrigin } from "@/lib/origin";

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
  sendPasswordResetEmail: vi.fn(async () => {}),
  sendDataExportReadyEmail: vi.fn(async () => {}),
  sendNewSignInEmail: vi.fn(async () => {}),
  sendAccountDeletionRequestedEmail: vi.fn(async () => {}),
  sendAccountDeletionCancelledEmail: vi.fn(async () => {}),
  sendAccountDeletedEmail: vi.fn(async () => {}),
  sendSignInMethodEmail: vi.fn(async () => {}),
  sendStaffVerificationEmail: vi.fn(async () => {}),
}));

let tables: string | null = null;

/** Every test starts from an empty database (migrations table excepted). */
beforeEach(async () => {
  if (tables === null) {
    // The evidence access log can't be emptied (append-only trigger); tests tell rows apart by actor.
    const rows = await prisma.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'EvidenceAccessLog')`;
    tables = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  }
  if (tables) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
  vi.clearAllMocks();
});

afterAll(async () => {
  await prisma.$disconnect();
});
